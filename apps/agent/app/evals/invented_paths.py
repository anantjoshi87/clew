"""Deterministic invented-path check for explanations.

Extracts every path-shaped token in an explanation and tests it against
the exact set of paths the model was shown. Anything else was invented.

Per spec constraints:
- Deterministic code, not a model grading a model. Set membership has an exact answer.
- Runs as a live evaluator against real traffic and against recent saved explanations.
"""

from __future__ import annotations

import argparse
import logging
import os
import re
import sys
from collections.abc import Iterable
from dataclasses import asdict, dataclass
from typing import Any

from ..core.config import is_tracing_configured
from ..core.env import load_environment

# Ensure unified environment is loaded
load_environment()

logger = logging.getLogger(__name__)

# Known file extensions in source code repositories
CODE_EXTENSIONS: frozenset[str] = frozenset(
    {
        ".ts",
        ".tsx",
        ".js",
        ".jsx",
        ".mjs",
        ".cjs",
        ".json",
        ".css",
        ".scss",
        ".sass",
        ".less",
        ".py",
        ".sql",
        ".html",
        ".yaml",
        ".yml",
        ".md",
        ".toml",
        ".lock",
        ".env",
        ".svg",
        ".prisma",
        ".graphql",
        ".gql",
        ".ico",
    }
)

KNOWN_FRAMEWORKS: frozenset[str] = frozenset(
    {
        "next.js",
        "node.js",
        "vue.js",
        "react.js",
        "express.js",
        "nest.js",
        "nuxt.js",
        "angular.js",
    }
)

# Punctuation to strip from token boundaries
TRAILING_PUNCTUATION = '.,:;!?()[]{}"\'`'
LEADING_PUNCTUATION = '.,:;!?()[]{}"\'`<'


@dataclass
class InventedPathResult:
    """Result of an invented-path check on an explanation."""

    passed: bool
    score: float
    total_tokens: int
    valid_paths: list[str]
    invented_paths: list[str]
    allowed_paths: list[str]
    explanation_id: str | None = None

    def as_dict(self) -> dict[str, Any]:
        """Convert the result dataclass to a dictionary."""
        return asdict(self)


def normalize_token(token: str) -> str:
    """Normalize unicode hyphens, slashes, and boundary punctuation."""
    t = token.strip()
    # Normalize unicode hyphens
    t = t.replace("\u2011", "-").replace("\u2010", "-").replace("\u2212", "-")
    # Strip boundary punctuation
    t = t.strip(TRAILING_PUNCTUATION).strip(LEADING_PUNCTUATION)
    # Strip leading / or ./
    t = re.sub(r"^\.?/+", "", t)
    # Strip trailing /* or /
    t = re.sub(r"/\*+$", "", t)
    t = re.sub(r"/+$", "", t)
    return t


def is_path_shaped(token: str, from_backticks: bool = False) -> bool:
    """Determine whether a token looks like a file path or folder path."""
    t = normalize_token(token)
    if not t or " " in t:
        return False

    # Ignore URLs
    if t.startswith("http://") or t.startswith("https://"):
        return False

    # Ignore HTML tags and JSX elements
    if t.startswith("<") or t.endswith(">"):
        return False

    # Ignore function calls, method calls, expressions with parens or quotes
    if any(c in t for c in "()[]{}'\";="):
        return False

    # Ignore known framework names
    if t.lower() in KNOWN_FRAMEWORKS:
        return False

    has_code_ext = any(t.lower().endswith(ext) for ext in CODE_EXTENSIONS)
    if has_code_ext:
        return True

    # Folder paths or extensionless files (e.g. Dockerfile)
    common_roots = (
        "src/",
        "app/",
        "apps/",
        "lib/",
        "components/",
        "packages/",
        "features/",
        "infrastructure/",
        "./",
        "../",
        "backend/",
        "frontend/",
        "routes/",
        "controllers/",
        "models/",
        "middlewares/",
        "services/",
        "utils/",
        "types/",
        "hooks/",
    )
    if any(t.lower().startswith(r) for r in common_roots):
        return True

    special_files = {"dockerfile", "makefile", "procfile", "gemfile", "rakefile", "license"}
    if t.lower() in special_files:
        return True

    return False


def extract_path_tokens(text: str) -> list[str]:
    """Extract all path-shaped tokens from an explanation.

    Extracts backticked paths (`path/to/file.tsx`) and bare paths in prose,
    deduplicating while preserving order. Backticked spans are stripped before
    prose scanning so substrings inside backticks are never extracted twice.
    """
    seen: set[str] = set()
    tokens: list[str] = []

    # 1. Backticked tokens
    backticked = re.findall(r"`([^`]+)`", text)
    for b in backticked:
        norm = normalize_token(b)
        if norm and is_path_shaped(norm, from_backticks=True) and norm not in seen:
            seen.add(norm)
            tokens.append(norm)

    # 2. Bare path tokens in prose strictly outside backticks or code blocks
    clean_prose = re.sub(r"```[\s\S]*?```", " ", text)
    clean_prose = re.sub(r"`[^`]*`", " ", clean_prose)
    clean_prose = clean_prose.replace("**", " ").replace("*", " ")

    prose_pattern = re.compile(
        r"\b([a-zA-Z0-9_./\-]+(?:\.(?:ts|tsx|js|jsx|json|css|scss|py|sql|html|yaml|yml|md|toml|lock|env)|/[a-zA-Z0-9_./\-]+))\b"
    )
    for m in prose_pattern.finditer(clean_prose):
        norm = normalize_token(m.group(1))
        if norm and is_path_shaped(norm, from_backticks=False) and norm not in seen:
            seen.add(norm)
            tokens.append(norm)

    return tokens


def check_invented_paths(
    explanation: str,
    allowed_paths: Iterable[str],
    *,
    allow_basename_fallback: bool = True,
    explanation_id: str | None = None,
) -> InventedPathResult:
    """Test every path-shaped token in an explanation against allowed paths.

    A token is valid if:
    1. It exactly matches an allowed path (after path normalization), OR
    2. (If allow_basename_fallback is True) It matches an allowed path's basename or relative suffix.

    Anything else was invented.
    """
    norm_allowed: set[str] = {
        normalize_token(p) for p in allowed_paths if p and normalize_token(p)
    }

    allowed_basenames: dict[str, str] = {}
    for p in norm_allowed:
        base = p.split("/")[-1]
        if base:
            allowed_basenames[base] = p

    path_tokens = extract_path_tokens(explanation)
    valid: list[str] = []
    invented: list[str] = []

    for token in path_tokens:
        t = normalize_token(token)
        if not t:
            continue

        # Exact match
        if t in norm_allowed:
            valid.append(token)
            continue

        # Suffix / basename match
        if allow_basename_fallback:
            if t in allowed_basenames:
                valid.append(token)
                continue
            if any(p.endswith("/" + t) or p == t for p in norm_allowed):
                valid.append(token)
                continue
            # Directory prefix match (e.g. 'lib/parser' when 'lib/parser/adapters/docusaurus.ts' is allowed)
            if any(p.startswith(t + "/") for p in norm_allowed):
                valid.append(token)
                continue

        # Not found in allowed set -> INVENTED
        invented.append(token)

    total = len(valid) + len(invented)
    passed = len(invented) == 0
    score = 1.0 if passed else (len(valid) / total if total > 0 else 1.0)

    return InventedPathResult(
        passed=passed,
        score=round(score, 4),
        total_tokens=total,
        valid_paths=valid,
        invented_paths=invented,
        allowed_paths=sorted(norm_allowed),
        explanation_id=explanation_id,
    )


_ls_client: Any | None = None


def _get_langsmith_client() -> Any:
    """Return a cached module-level LangSmith Client instance."""
    global _ls_client
    if _ls_client is None:
        from langsmith import Client

        _ls_client = Client()
    return _ls_client


def evaluate_live_explanation(
    content: str,
    allowed_paths: Iterable[str],
    run_id: str | None = None,
) -> InventedPathResult:
    """Run invented-path check live on real traffic and submit LangSmith feedback."""
    result = check_invented_paths(content, allowed_paths)

    if run_id and is_tracing_configured():
        try:
            ls_client = _get_langsmith_client()
            comment = None
            if result.invented_paths:
                comment = f"Invented paths ({len(result.invented_paths)}): {', '.join(result.invented_paths)}"
            ls_client.create_feedback(
                run_id=run_id,
                key="invented_paths",
                score=1.0 if result.passed else 0.0,
                value="pass" if result.passed else "fail",
                comment=comment,
            )
        except Exception:
            logger.warning(
                "Failed to submit live LangSmith feedback for run %s",
                run_id,
                exc_info=True,
            )

    return result


def fetch_recent_explanations_from_db(
    limit: int = 20,
) -> list[tuple[dict[str, Any], set[str]]]:
    """Fetch recent real explanations from Supabase along with their allowed paths."""
    from supabase import create_client

    supabase_url = os.getenv("NEXT_PUBLIC_SUPABASE_URL") or os.getenv("SUPABASE_URL")
    secret_key = os.getenv("SUPABASE_SECRET_KEY") or os.getenv(
        "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"
    )

    if not supabase_url or not secret_key:
        raise RuntimeError("Supabase configuration missing in environment.")

    sb = create_client(supabase_url, secret_key)
    res = (
        sb.table("explanations")
        .select("id, content, model, hash, file_id, analysis_id, created_at")
        .order("created_at", desc=True)
        .limit(limit)
        .execute()
    )

    exps = res.data or []
    file_ids = [e["file_id"] for e in exps if e.get("file_id")]

    # Bulk fetch files for target files
    files_by_id: dict[str, str] = {}
    if file_ids:
        f_res = sb.table("files").select("id, path").in_("id", file_ids).execute()
        for f in f_res.data or []:
            files_by_id[f["id"]] = f["path"]

        # Bulk fetch edges in and out
        edges_out_res = (
            sb.table("edges")
            .select("source_file_id, target_file_id")
            .in_("source_file_id", file_ids)
            .execute()
        )
        edges_in_res = (
            sb.table("edges")
            .select("source_file_id, target_file_id")
            .in_("target_file_id", file_ids)
            .execute()
        )

        all_neighbor_ids: set[str] = set()
        for e in edges_out_res.data or []:
            if e.get("target_file_id"):
                all_neighbor_ids.add(e["target_file_id"])
        for e in edges_in_res.data or []:
            if e.get("source_file_id"):
                all_neighbor_ids.add(e["source_file_id"])

        if all_neighbor_ids:
            for n_f in (
                sb.table("files")
                .select("id, path")
                .in_("id", list(all_neighbor_ids))
                .execute()
                .data
                or []
            ):
                files_by_id[n_f["id"]] = n_f["path"]

        # Map edges to sources/targets
        deps_by_source: dict[str, set[str]] = {}
        dep_bys_by_target: dict[str, set[str]] = {}
        for e in edges_out_res.data or []:
            src = e.get("source_file_id")
            tgt = e.get("target_file_id")
            if src and tgt and tgt in files_by_id:
                deps_by_source.setdefault(src, set()).add(files_by_id[tgt])
        for e in edges_in_res.data or []:
            src = e.get("source_file_id")
            tgt = e.get("target_file_id")
            if src and tgt and src in files_by_id:
                dep_bys_by_target.setdefault(tgt, set()).add(files_by_id[src])

    records: list[tuple[dict[str, Any], set[str]]] = []
    for exp in exps:
        allowed: set[str] = set()
        file_id = exp.get("file_id")

        if file_id and file_id in files_by_id:
            allowed.add(files_by_id[file_id])
            allowed.update(deps_by_source.get(file_id, set()))
            allowed.update(dep_bys_by_target.get(file_id, set()))
        elif exp.get("hash") and "folder:" in exp["hash"]:
            parts = exp["hash"].split(":")
            if len(parts) >= 3:
                allowed.add(parts[2])
            folder_files = [parts[i] for i in range(3, len(parts), 2)]
            for ff in folder_files:
                allowed.add(ff)
            analysis_id = exp.get("analysis_id")
            if folder_files and analysis_id:
                folder_f_res = (
                    sb.table("files")
                    .select("id, path")
                    .eq("analysis_id", analysis_id)
                    .in_("path", folder_files)
                    .execute()
                )
                ff_ids = [f["id"] for f in (folder_f_res.data or []) if f.get("id")]
                if ff_ids:
                    f_out_e = (
                        sb.table("edges")
                        .select("target_file_id")
                        .in_("source_file_id", ff_ids)
                        .execute()
                    )
                    f_in_e = (
                        sb.table("edges")
                        .select("source_file_id")
                        .in_("target_file_id", ff_ids)
                        .execute()
                    )
                    fn_ids = list(
                        {e["target_file_id"] for e in (f_out_e.data or []) if e.get("target_file_id")}
                        | {e["source_file_id"] for e in (f_in_e.data or []) if e.get("source_file_id")}
                    )
                    if fn_ids:
                        fn_res = (
                            sb.table("files")
                            .select("path")
                            .in_("id", fn_ids)
                            .execute()
                        )
                        for fn in (fn_res.data or []):
                            if fn.get("path"):
                                allowed.add(fn["path"])

        records.append((exp, allowed))

    return records


def run_cli() -> None:
    """CLI runner to test invented paths against real explanations and test spliced made-up files."""
    parser = argparse.ArgumentParser(
        description="Deterministic invented-path check."
    )
    parser.add_argument(
        "--limit",
        type=int,
        default=15,
        help="Number of recent real explanations to check from DB.",
    )
    parser.add_argument(
        "--splice",
        type=str,
        default=None,
        help="Test acceptance check 2: splice a made-up filename into an explanation and verify it is caught.",
    )
    args = parser.parse_args()

    print("==================================================")
    print("Clew Eval: Deterministic Invented-Path Check")
    print("==================================================")

    # Acceptance Check 2: Made-up filename spliced in
    if args.splice:
        test_file = args.splice
        base_explanation = (
            f"The component `apps/web/src/components/canvas/right-pane.tsx` "
            f"imports `{test_file}` to handle background task coordination."
        )
        allowed = {
            "apps/web/src/components/canvas/right-pane.tsx",
            "apps/web/src/lib/types.ts",
        }
        res = check_invented_paths(base_explanation, allowed)
        print(f"\n[Splice Test] Spliced made-up file: '{test_file}'")
        print(f"  Allowed paths: {allowed}")
        print(f"  Result: passed={res.passed}, score={res.score}")
        print(f"  Invented paths caught: {res.invented_paths}")
        if not res.passed and test_file in res.invented_paths:
            print("  -> SUCCESS: Made-up filename was caught deterministically!")
        else:
            print("  -> ERROR: Failed to catch made-up filename.")
        return

    # Default splice test verification as part of regular run
    sample_allowed = {"src/components/button.tsx", "src/lib/utils.ts"}
    spliced_text = "This file imports `src/lib/utils.ts` and `src/invented/ghost-service.ts`."
    spliced_res = check_invented_paths(spliced_text, sample_allowed)
    assert not spliced_res.passed, "Must catch spliced made-up file"
    assert "src/invented/ghost-service.ts" in spliced_res.invented_paths

    # Acceptance Check 1: Real recent explanations
    try:
        exps = fetch_recent_explanations_from_db(limit=args.limit)
    except Exception as e:
        print(f"Error connecting to database: {e}")
        sys.exit(1)

    print(f"\nEvaluating {len(exps)} recent real explanations from database...\n")

    passed_count = 0
    total_evaluated = 0
    failures: list[InventedPathResult] = []

    for exp, allowed in exps:
        content = exp.get("content", "")
        if not content or not allowed:
            continue

        total_evaluated += 1
        res = check_invented_paths(
            content, allowed, explanation_id=exp.get("id")
        )

        status_str = "PASS" if res.passed else "FAIL"
        if res.passed:
            passed_count += 1
        else:
            failures.append(res)

        exp_id_short = (exp.get("id") or "")[:8]
        created = (exp.get("created_at") or "")[:19]
        print(
            f"[{status_str}] {exp_id_short} ({created}) tokens={res.total_tokens} score={res.score}"
        )

    overall_accuracy = (
        (passed_count / total_evaluated * 100.0) if total_evaluated > 0 else 0.0
    )
    print("\n--------------------------------------------------")
    print(
        f"Summary: {passed_count}/{total_evaluated} explanations passed ({overall_accuracy:.1f}%)"
    )
    print("--------------------------------------------------")

    if total_evaluated == 0:
        sys.exit(1)

    if failures:
        print(f"\nFlagged Failures ({len(failures)}):")
        for f in failures:
            print(f"\nExplanation ID: {f.explanation_id}")
            print(f"  Flagged invented paths: {f.invented_paths}")
            print(f"  Allowed paths ({len(f.allowed_paths)}):")
            for p in f.allowed_paths[:10]:
                print(f"    - {p}")
            if len(f.allowed_paths) > 10:
                print(f"    ... and {len(f.allowed_paths) - 10} more")
            print(
                "  -> Confirm by hand: the flagged paths above do not appear in the allowed list."
            )

    print("\n[Splice Check Verification]")
    print(
        f"Verified: Splicing '{spliced_res.invented_paths[0]}' into explanation was caught (score={spliced_res.score})."
    )


if __name__ == "__main__":
    run_cli()
