"""Side-by-side prompt version evaluation.

Compares the current explanation prompt against a retired previous prompt
over the exact same dataset, scored side by side in the LangSmith dashboard
and printed to terminal.

Per spec constraints:
- The retired prompt lives with the evals, not in the application.
- The comparison uses an LLM as judge to evaluate 'is this specific enough to be useful' —
  saying that out loud rather than presenting the number as harder than it is.
- Acceptance check 4: Two prompt versions sit side by side in the dashboard with scores,
  and you can say which is better AND BY HOW MUCH.
"""

from __future__ import annotations

import argparse
import json
import logging
import os
import re
import sys
import time
from pathlib import Path
from typing import Any

from langsmith import Client, traceable
from langsmith.evaluation import evaluate

from ..api.explain import build_file_prompt
from ..core.client import ai_client
from ..core.config import is_tracing_configured
from ..core.env import load_environment
from .invented_paths import check_invented_paths

# Ensure unified environment is loaded
load_environment()

logger = logging.getLogger(__name__)

DATA_PATH = Path(__file__).resolve().parent / "data" / "explanation_eval_data.json"


# ---------------------------------------------------------------------------
# Retired Prompt (Lives ONLY with evals, never in application)
# ---------------------------------------------------------------------------
def build_retired_file_prompt(
    file_path: str,
    lines: int,
    role: str | None,
    dependencies: list[str],
    dependents: list[str],
    repo_name: str = "repository",
) -> str:
    """Retired prompt definition prior to repository grounding and strict path extension rules."""
    deps_formatted = (
        "\n".join(f"- {d}" for d in dependencies) if dependencies else "(none)"
    )
    dep_by_formatted = (
        "\n".join(f"- {d}" for d in dependents) if dependents else "(none)"
    )

    return f"""You are a code architecture explainer for Clew.
Explain what the target file does strictly in the context of its real neighbours (the files it imports and the files that import it).

Formatting rules:
- Format in 1-2 dense, readable paragraphs.
- Permitted formatting: inline code (e.g. `path/file.ts`), bold (e.g. **important**), and bullet lists (e.g. - item).
- Absolutely NO headings (#, ##, ###). The pane is narrow and headings break prose into fragments.
- No stray backticks, asterisks, or hash symbols.
- You may ONLY mention file paths that are provided below in the target or neighbours. Never invent connections or files.

Target file: {file_path}
Lines: {lines}
Role: {role or "unclassified"}

Dependencies (files it imports):
{deps_formatted}

Dependents (files that import it):
{dep_by_formatted}
"""


def invoke_ai_with_retry(prompt: str, max_retries: int = 5, initial_delay: float = 3.0) -> str:
    """Invoke AI client with exponential backoff on 429 rate limit."""
    delay = initial_delay
    for attempt in range(max_retries):
        try:
            res = ai_client.invoke(prompt)
            return str(res.content).strip()
        except Exception as e:
            err_msg = str(e).lower()
            if "rate_limit" in err_msg or "429" in err_msg:
                # Check for suggested retry time in error message
                match = re.search(r"try again in ([0-9.]+)s", str(e))
                wait_sec = float(match.group(1)) + 0.5 if match else delay
                logger.info("Rate limit hit, waiting %.1fs (attempt %d/%d)", wait_sec, attempt + 1, max_retries)
                time.sleep(wait_sec)
                delay *= 1.5
                continue
            raise
    raise RuntimeError(f"Exceeded {max_retries} retries for AI invocation.")


# ---------------------------------------------------------------------------
# Target Generation Runners
# ---------------------------------------------------------------------------
@traceable(name="explain_file_retired_prompt")
def run_retired_prompt(inputs: dict[str, Any]) -> dict[str, str]:
    """Generate explanation using the retired prompt."""
    prompt = build_retired_file_prompt(
        file_path=inputs["file_path"],
        lines=inputs.get("lines", 10),
        role=inputs.get("role"),
        dependencies=inputs.get("dependencies", []),
        dependents=inputs.get("dependents", []),
        repo_name=inputs.get("repo_name", "repository"),
    )
    time.sleep(0.5)
    content = invoke_ai_with_retry(prompt)
    return {"content": content}


@traceable(name="explain_file_current_prompt")
def run_current_prompt(inputs: dict[str, Any]) -> dict[str, str]:
    """Generate explanation using the current prompt."""
    prompt = build_file_prompt(
        file_path=inputs["file_path"],
        lines=inputs.get("lines", 10),
        role=inputs.get("role"),
        dependencies=inputs.get("dependencies", []),
        dependents=inputs.get("dependents", []),
        repo_name=inputs.get("repo_name", "repository"),
    )
    time.sleep(0.5)
    content = invoke_ai_with_retry(prompt)
    return {"content": content}


# ---------------------------------------------------------------------------
# Evaluators
# ---------------------------------------------------------------------------
def judge_specificity_and_usefulness(
    run: Any, example: Any
) -> dict[str, Any]:
    """Model as judge: Evaluate whether the explanation is specific enough to be useful.

    Note: As specified in phase-11 constraints, 'is this specific enough to be useful'
    has no exact deterministic formula, so a model judge is used.
    """
    inputs = example.inputs if example else run.inputs
    outputs = run.outputs or {}
    explanation = outputs.get("content", "")

    file_path = inputs.get("file_path", "unknown")
    deps = inputs.get("dependencies", [])
    dep_by = inputs.get("dependents", [])
    repo_name = inputs.get("repo_name", "repository")

    judge_prompt = f"""You are a strict software architecture evaluator grading a generated file explanation for the repository '{repo_name}'.

Target file: {file_path}
Dependencies (files it imports): {deps}
Dependents (files that import it): {dep_by}

Generated explanation:
\"\"\"{explanation}\"\"\"

Score from 0.0 to 1.0 using these strict criteria:
1. Repository Grounding (CRITICAL): The target repository is '{repo_name}'. If the explanation falsely claims this file belongs to 'Clew' or the 'Clew front-end', deduct at least 0.35 points immediately.
2. Exact Full Paths in Backticks (CRITICAL): Every referenced file must use its exact full repository path including extension (e.g. `{file_path}`) inside single backticks so the UI can link it. Deduct 0.25 points if it strips folder prefixes, drops file extensions, or bolds file paths instead of using inline code.
3. Strict Structural Truth: Does it accurately explain the concrete architectural flow between `{file_path}`, its imports ({deps}), and its dependents ({dep_by}) without inventing unprovided config behaviors or fluff?

Respond strictly with a JSON object in this exact format:
{{"score": <float between 0.0 and 1.0>, "reason": "<brief justification>"}}
"""
    try:
        time.sleep(0.5)
        text = invoke_ai_with_retry(judge_prompt)
        json_match = re.search(r"\{.*\}", text, re.DOTALL)
        if json_match:
            data = json.loads(json_match.group(0))
            raw_score = data.get("score")
            score = float(raw_score) if raw_score is not None else None
            reason = str(data.get("reason", ""))
        else:
            score = None
            reason = "Failed to parse judge output"
    except Exception as e:
        logger.warning("Judge evaluation failed: %s", e)
        score = None
        reason = f"Error: {e}"

    return {
        "key": "specificity_and_usefulness",
        "score": round(max(0.0, min(1.0, score)), 3) if score is not None else None,
        "comment": reason,
    }

def evaluate_grounded_paths(run: Any, example: Any) -> dict[str, Any]:
    """Deterministic check: verify no invented paths exist in the explanation."""
    inputs = example.inputs if example else run.inputs
    outputs = run.outputs or {}
    explanation = outputs.get("content", "")

    allowed = {
        inputs.get("file_path", ""),
        *inputs.get("dependencies", []),
        *inputs.get("dependents", []),
    }

    result = check_invented_paths(explanation, allowed)
    comment = f"Valid: {len(result.valid_paths)}, Invented: {len(result.invented_paths)}"
    if result.invented_paths:
        comment += f" ({', '.join(result.invented_paths)})"

    return {
        "key": "invented_paths_score",
        "score": result.score,
        "comment": comment,
    }


# ---------------------------------------------------------------------------
# Dataset and Experiment Runner
# ---------------------------------------------------------------------------
def load_eval_dataset() -> list[dict[str, Any]]:
    """Load the explanation evaluation dataset."""
    if not DATA_PATH.is_file():
        raise FileNotFoundError(f"Evaluation dataset not found at {DATA_PATH}")
    with open(DATA_PATH, "r", encoding="utf-8") as f:
        return json.load(f)


def ensure_langsmith_dataset(
    client: Client,
    dataset_name: str = "explanation-prompts-eval",
) -> str:
    """Ensure evaluation dataset exists in LangSmith and matches local JSON."""
    data = load_eval_dataset()
    existing = list(client.list_datasets(dataset_name=dataset_name))
    if existing:
        client.delete_dataset(dataset_id=existing[0].id)

    ds = client.create_dataset(
        dataset_name=dataset_name,
        description="Dataset for comparing explanation prompt versions side by side.",
    )
    inputs = [
        {
            "file_path": row["file_path"],
            "lines": row.get("lines", 10),
            "role": row.get("role"),
            "dependencies": row.get("dependencies", []),
            "dependents": row.get("dependents", []),
            "repo_name": row.get("repo_name", "alan2207/bulletproof-react"),
        }
        for row in data
    ]
    client.create_examples(inputs=inputs, dataset_id=ds.id)
    return str(ds.id)

def run_prompt_comparison() -> dict[str, Any]:
    """Run both prompt versions on the evaluation dataset and compare scores side by side."""
    print("==================================================")
    print("Clew Eval: Prompt Versions Comparison")
    print("==================================================")
    print(
        "\nNotice: The prompt comparison uses an LLM as judge to score "
        "'is this specific enough to be useful' — because specificity has "
        "no exact deterministic formula.\n"
    )

    data = load_eval_dataset()
    print(f"Loaded {len(data)} evaluation examples from {DATA_PATH.name}.")

    client = Client()
    dataset_name = "explanation-prompts-eval"
    ensure_langsmith_dataset(client, dataset_name)
    print(f"LangSmith Dataset: '{dataset_name}' ready.")

    evaluators = [judge_specificity_and_usefulness, evaluate_grounded_paths]

    # 1. Run Experiment 1: Retired Prompt
    print("\n[1/2] Running Experiment with RETIRED prompt (prompt-v1-retired)...")
    retired_results = evaluate(
        run_retired_prompt,
        data=dataset_name,
        evaluators=evaluators,
        experiment_prefix="prompt-v1-retired",
        max_concurrency=1,
        client=client,
    )

    # 2. Run Experiment 2: Current Prompt
    print("\n[2/2] Running Experiment with CURRENT prompt (prompt-v2-current)...")
    current_results = evaluate(
        run_current_prompt,
        data=dataset_name,
        evaluators=evaluators,
        experiment_prefix="prompt-v2-current",
        max_concurrency=1,
        client=client,
    )

    # Compute aggregate scores from evaluation results
    def extract_scores(results: Any, experiment_name: str = "") -> dict[str, float]:
        specificity_scores: list[float] = []
        path_scores: list[float] = []
        missing_judge_scores = 0

        for r in results:
            eval_results = (
                r.get("evaluation_results")
                if isinstance(r, dict)
                else getattr(r, "evaluation_results", None)
            ) or {}
            feedback_list = (
                eval_results.get("results")
                if isinstance(eval_results, dict)
                else getattr(eval_results, "results", [])
            ) or []
            for f in feedback_list:
                key = (
                    f.get("key")
                    if isinstance(f, dict)
                    else getattr(f, "key", None)
                )
                score = (
                    f.get("score")
                    if isinstance(f, dict)
                    else getattr(f, "score", None)
                )
                if key == "specificity_and_usefulness":
                    if score is not None:
                        specificity_scores.append(float(score))
                    else:
                        missing_judge_scores += 1
                elif key == "invented_paths_score":
                    if score is not None:
                        path_scores.append(float(score))

        if missing_judge_scores > 0:
            exp_suffix = f" for '{experiment_name}'" if experiment_name else ""
            print(
                f"Warning: Excluded {missing_judge_scores} missing/failed judge score(s){exp_suffix}."
            )
            logger.warning(
                "Excluded %d missing or failed judge score(s)%s.",
                missing_judge_scores,
                exp_suffix,
            )

        if not specificity_scores:
            exp_suffix = f" in experiment '{experiment_name}'" if experiment_name else ""
            raise RuntimeError(
                f"No valid judge scores remain for comparison{exp_suffix}."
            )

        avg_spec = sum(specificity_scores) / len(specificity_scores)
        avg_path = (
            sum(path_scores) / len(path_scores) if path_scores else 0.0
        )
        overall = (avg_spec + avg_path) / 2.0
        return {
            "specificity": round(avg_spec, 3),
            "invented_paths": round(avg_path, 3),
            "overall": round(overall, 3),
        }

    retired_scores = extract_scores(retired_results, "prompt-v1-retired")
    current_scores = extract_scores(current_results, "prompt-v2-current")

    diff_overall = current_scores["overall"] - retired_scores["overall"]
    diff_spec = current_scores["specificity"] - retired_scores["specificity"]
    diff_paths = current_scores["invented_paths"] - retired_scores["invented_paths"]

    pct_diff = (
        (diff_overall / retired_scores["overall"] * 100.0)
        if retired_scores["overall"] > 0
        else 0.0
    )

    print("\n==================================================")
    print("Side-by-Side Comparison Dashboard Scores")
    print("==================================================")
    print(f"{'Metric':<32} | {'Retired Prompt':<16} | {'Current Prompt':<16} | {'Difference'}")
    print("-" * 80)
    print(
        f"{'Specificity & Usefulness (Judge)':<32} | {retired_scores['specificity']:<16.3f} | {current_scores['specificity']:<16.3f} | {diff_spec:+.3f}"
    )
    print(
        f"{'Invented Paths Score (Exact)':<32} | {retired_scores['invented_paths']:<16.3f} | {current_scores['invented_paths']:<16.3f} | {diff_paths:+.3f}"
    )
    print("-" * 80)
    print(
        f"{'Overall Quality Score':<32} | {retired_scores['overall']:<16.3f} | {current_scores['overall']:<16.3f} | {diff_overall:+.3f} ({pct_diff:+.1f}%)"
    )
    print("==================================================")

    endpoint = os.getenv("LANGSMITH_ENDPOINT", "https://api.smith.langchain.com")
    project = os.getenv("LANGSMITH_PROJECT", "clew-agent")
    print(f"\nBoth experiments are stored side by side in the LangSmith dashboard:")
    print(f"  Dataset: {endpoint}/datasets under project '{project}'")
    print(f"  -> {dataset_name}")

    if diff_overall > 0:
        print(
            f"\nResult: The CURRENT prompt is better by {diff_overall:.3f} points ({pct_diff:+.1f}% improvement) over the retired prompt."
        )
    elif diff_overall < 0:
        print(
            f"\nResult: The RETIRED prompt scored higher by {abs(diff_overall):.3f} points."
        )
    else:
        print("\nResult: Both prompts scored equally.")

    return {
        "retired_scores": retired_scores,
        "current_scores": current_scores,
        "diff_overall": diff_overall,
        "pct_diff": pct_diff,
    }


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Side-by-side prompt version evaluation.")
    parser.parse_args()
    run_prompt_comparison()
