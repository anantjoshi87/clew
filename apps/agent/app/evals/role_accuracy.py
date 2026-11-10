"""Role classification accuracy evaluator.

Evaluates AI file classifier accuracy against convention-assigned ground truth.
Convention already assigns roles it can be certain of, and those files never
reach the model in normal operation — making them a held-out set with real ground truth.

Per spec constraints:
- Hide the role, ask the model, compare.
- Holds only files whose conventional role is one the classifier is actually allowed to return.
- Acceptance check 3: Returns a percentage over a dataset of at least thirty files.
"""

from __future__ import annotations

import argparse
import json
import logging
from dataclasses import asdict, dataclass
from pathlib import Path
from typing import Any

from ..api.explain import classify_file_traced
from ..core.config import ALLOWED_NON_STRUCTURAL_ROLES, is_tracing_configured
from ..core.env import load_environment

# Ensure unified environment is loaded
load_environment()

logger = logging.getLogger(__name__)

DATA_PATH = Path(__file__).resolve().parent / "data" / "role_ground_truth.json"


@dataclass
class RoleEvaluationItem:
    """Evaluation item comparing predicted role to ground truth for a file."""

    file_path: str
    lines: int
    imports: list[str]
    imported_by: list[str]
    ground_truth_role: str
    predicted_role: str | None = None
    correct: bool = False


@dataclass
class RoleAccuracyResult:
    """Aggregated evaluation results for file role classification."""

    total: int
    correct: int
    accuracy_percentage: float
    per_role_stats: dict[str, dict[str, Any]]
    items: list[RoleEvaluationItem]

    def as_dict(self) -> dict[str, Any]:
        """Convert the accuracy result into a dictionary."""
        return {
            "total": self.total,
            "correct": self.correct,
            "accuracy_percentage": round(self.accuracy_percentage, 2),
            "per_role_stats": self.per_role_stats,
            "items": [asdict(i) for i in self.items],
        }


def load_ground_truth_dataset(path: Path | None = None) -> list[dict[str, Any]]:
    """Load the held-out role dataset with convention-assigned ground truth."""
    dataset_file = path or DATA_PATH
    if not dataset_file.is_file():
        raise FileNotFoundError(f"Role ground truth dataset not found at {dataset_file}")

    with open(dataset_file, "r", encoding="utf-8") as f:
        data = json.load(f)

    # Validate constraints: role must be in ALLOWED_NON_STRUCTURAL_ROLES
    filtered: list[dict[str, Any]] = []
    for item in data:
        role = item.get("ground_truth_role", "").lower().strip()
        if role in ALLOWED_NON_STRUCTURAL_ROLES:
            filtered.append(item)
        else:
            logger.warning(
                "Skipping file %s with forbidden ground truth role '%s'",
                item.get("file_path"),
                role,
            )

    return filtered


import time
from concurrent.futures import ThreadPoolExecutor, as_completed

def classify_with_retry(
    file_path: str,
    lines: int,
    imports: list[str],
    imported_by: list[str],
    max_retries: int = 5,
) -> str:
    """Classify file with exponential backoff on 429 rate limit."""
    delay = 2.0
    for attempt in range(max_retries):
        try:
            return classify_file_traced(
                file_path=file_path,
                lines=lines,
                imports=imports,
                imported_by=imported_by,
            ).lower().strip()
        except Exception as e:
            if "rate_limit" in str(e).lower() or "429" in str(e):
                if attempt < max_retries - 1:
                    time.sleep(delay)
                    delay *= 1.5
                    continue
            raise

def evaluate_role_accuracy(
    dataset: list[dict[str, Any]] | None = None,
    limit: int | None = None,
    max_workers: int = 3,
) -> RoleAccuracyResult:
    """Evaluate role accuracy over the dataset concurrently, hiding the ground truth role from the model."""
    data = dataset or load_ground_truth_dataset()
    if limit:
        data = data[:limit]

    def eval_single(row: dict[str, Any]) -> RoleEvaluationItem:
        """Evaluate a single dataset row against the classification model."""
        expected = row["ground_truth_role"].lower().strip()
        file_path = row["file_path"]
        lines = int(row.get("lines", 10))
        imports = list(row.get("imports", []))
        imported_by = list(row.get("imported_by", []))

        # Model is queried with role HIDDEN
        predicted = classify_with_retry(
            file_path=file_path,
            lines=lines,
            imports=imports,
            imported_by=imported_by,
        )

        is_match = (predicted == expected)
        return RoleEvaluationItem(
            file_path=file_path,
            lines=lines,
            imports=imports,
            imported_by=imported_by,
            ground_truth_role=expected,
            predicted_role=predicted,
            correct=is_match,
        )

    items: list[RoleEvaluationItem] = []
    # Rate paced execution to stay under 30 RPM limit
    with ThreadPoolExecutor(max_workers=max_workers) as executor:
        futures = {executor.submit(eval_single, row): row for row in data}
        for future in as_completed(futures):
            items.append(future.result())

    # Sort items by file_path for deterministic presentation
    items.sort(key=lambda x: x.file_path)

    correct_count = sum(1 for i in items if i.correct)
    role_totals: dict[str, int] = {}
    role_corrects: dict[str, int] = {}

    for item in items:
        role_totals[item.ground_truth_role] = role_totals.get(item.ground_truth_role, 0) + 1
        if item.correct:
            role_corrects[item.ground_truth_role] = role_corrects.get(item.ground_truth_role, 0) + 1

    total = len(items)
    accuracy = (correct_count / total * 100.0) if total > 0 else 0.0

    per_role_stats: dict[str, dict[str, Any]] = {}
    for role, tot in role_totals.items():
        corr = role_corrects.get(role, 0)
        pct = (corr / tot * 100.0) if tot > 0 else 0.0
        per_role_stats[role] = {
            "total": tot,
            "correct": corr,
            "accuracy_percentage": round(pct, 1),
        }

    return RoleAccuracyResult(
        total=total,
        correct=correct_count,
        accuracy_percentage=accuracy,
        per_role_stats=per_role_stats,
        items=items,
    )


def sync_to_langsmith_dataset(dataset_name: str = "role-accuracy-ground-truth") -> str | None:
    """Sync the held-out role dataset to LangSmith as an evaluation dataset."""
    if not is_tracing_configured():
        return None

    try:
        from langsmith import Client
        client = Client()

        data = load_ground_truth_dataset()
        # Check if dataset already exists
        existing = list(client.list_datasets(dataset_name=dataset_name))
        if existing:
            ds = existing[0]
        else:
            ds = client.create_dataset(
                dataset_name=dataset_name,
                description="Held-out files whose roles were assigned with certainty by convention.",
            )
            inputs = [
                {
                    "file_path": item["file_path"],
                    "lines": item.get("lines", 10),
                    "imports": item.get("imports", []),
                    "imported_by": item.get("imported_by", []),
                }
                for item in data
            ]
            outputs = [{"ground_truth_role": item["ground_truth_role"]} for item in data]
            client.create_examples(inputs=inputs, outputs=outputs, dataset_id=ds.id)

        return str(ds.id)
    except Exception as e:
        logger.debug("Failed to sync role dataset to LangSmith: %s", e)
        return None


def run_cli() -> None:
    """CLI runner for role accuracy evaluation."""
    parser = argparse.ArgumentParser(description="Evaluate role classification accuracy.")
    parser.add_argument("--limit", type=int, default=None, help="Limit number of files to evaluate.")
    parser.add_argument("--sync-langsmith", action="store_true", help="Sync dataset to LangSmith.")
    args = parser.parse_args()

    print("==================================================")
    print("Clew Eval: Role Classification Accuracy")
    print("==================================================")

    data = load_ground_truth_dataset()
    if args.limit:
        data = data[:args.limit]
    print(f"Loaded {len(data)} held-out files from ground truth dataset.")
    print("Testing classifier (ground truth hidden during evaluation)...\n")

    result = evaluate_role_accuracy(data)

    print(f"{'Status':<8} | {'Ground Truth':<12} | {'Predicted':<12} | {'File Path'}")
    print("-" * 75)
    for item in result.items:
        status = "MATCH" if item.correct else "MISMATCH"
        print(
            f"{status:<8} | {item.ground_truth_role:<12} | {str(item.predicted_role):<12} | {item.file_path}"
        )

    print("\n--------------------------------------------------")
    print("Per-Role Breakdown:")
    for role, stats in sorted(result.per_role_stats.items()):
        print(f"  {role:<12}: {stats['correct']}/{stats['total']} ({stats['accuracy_percentage']}%)")

    print("--------------------------------------------------")
    print(
        f"Overall Role Accuracy: {result.accuracy_percentage:.1f}% ({result.correct}/{result.total} files)"
    )
    print("--------------------------------------------------")

    if args.sync_langsmith or is_tracing_configured():
        ds_id = sync_to_langsmith_dataset()
        if ds_id:
            print(f"LangSmith dataset synced: 'role-accuracy-ground-truth' (ID: {ds_id})")


if __name__ == "__main__":
    run_cli()
