"""Explanation and classification logic wrapped with LangSmith tracing.

The cache read occurs INSIDE the traced call so that cache hits appear
in LangSmith traces as recorded runs containing zero model calls and zero tokens.
"""

from typing import Any
from langsmith import traceable
from supabase import Client

from ..core.client import ai_client
from ..core.config import ALLOWED_NON_STRUCTURAL_ROLES, PINNED_MODEL
from ..db.cache import get_cached_explanation, set_cached_explanation


def build_file_prompt(
    file_path: str,
    lines: int,
    role: str | None,
    dependencies: list[str],
    dependents: list[str],
) -> str:
    """Build prompt for explaining a file within the context of its real neighbours."""
    deps_formatted = "\n".join(f"- {d}" for d in dependencies) if dependencies else "(none)"
    dep_by_formatted = "\n".join(f"- {d}" for d in dependents) if dependents else "(none)"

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


def build_folder_prompt(
    folder_path: str,
    files: list[dict[str, Any]],
    incoming_dependencies: list[str],
    outgoing_dependencies: list[str],
) -> str:
    """Build prompt for explaining a folded folder as an architectural module."""
    files_summary = "\n".join(
        f"- {f.get('path', f.get('relativePath', 'file'))} (role: {f.get('role', 'none')})"
        for f in files[:25]
    )
    in_summary = (
        "\n".join(f"- {d}" for d in incoming_dependencies[:25])
        if incoming_dependencies
        else "(none)"
    )
    out_summary = (
        "\n".join(f"- {d}" for d in outgoing_dependencies[:25])
        if outgoing_dependencies
        else "(none)"
    )

    return f"""You are a code architecture explainer for Clew.
Explain this folded folder: what is in here, and why does so much point at it.
Your answer must be about the folder as a coherent architectural module, NOT a summary of one file in it.

Formatting rules:
- Format in 1-2 dense, readable paragraphs.
- Permitted formatting: inline code (e.g. `src/utils`), bold (e.g. **folder**), and bullet lists (e.g. - item).
- Absolutely NO headings (#, ##, ###).
- No stray backticks, asterisks, or hash symbols.
- Explain what capability this folder provides to the rest of the application and why external files depend on it.

Folder: {folder_path} (contains {len(files)} files)

Files in folder:
{files_summary}

External files importing things in this folder:
{in_summary}

External files this folder imports:
{out_summary}
"""


def build_classify_prompt(
    file_path: str,
    lines: int,
    imports: list[str],
    imported_by: list[str],
) -> str:
    """Build prompt to classify files no adapter could identify into non-structural roles."""
    return f"""You are a code classifier for Clew.
Assign a single role to this file based on its path and imports.
Allowed roles (YOU MUST CHOOSE EXACTLY ONE):
- service
- repository
- model
- util
- config
- component
- hook

CONSTRAINTS:
- You may NEVER choose structural or routable roles: page, route, controller, layout, middleware are strictly forbidden.
- Output ONLY the role name in lowercase (e.g. 'util' or 'service') and nothing else.

File: {file_path}
Lines: {lines}
Imports: {imports[:15]}
Imported by: {imported_by[:15]}
"""


@traceable(name="explain_file", run_type="chain")
def explain_file_traced(
    analysis_id: str,
    file_path: str,
    content_hash: str,
    lines: int,
    role: str | None,
    dependencies: list[str],
    dependents: list[str],
    file_id: str | None = None,
    organization_id: str | None = None,
    supabase_client: Client | None = None,
    bypass_cache: bool = False,
) -> dict[str, Any]:
    """Explain a file. Cache read happens INSIDE the traced call."""
    org_id = organization_id or "default"
    # 1. The cache read happens inside the traced call unless bypassed
    if not bypass_cache:
        cached = get_cached_explanation(
            organization_id=org_id,
            model=PINNED_MODEL,
            target_type="file",
            target=file_path,
            content_hash=content_hash,
            file_id=file_id,
            analysis_id=analysis_id,
            supabase_client=supabase_client,
        )
        if cached is not None:
            return {
                "content": cached,
                "cached": True,
                "model": PINNED_MODEL,
                "hash": content_hash,
            }

    # 2. Cache miss: invoke pinned model
    prompt = build_file_prompt(
        file_path=file_path,
        lines=lines,
        role=role,
        dependencies=dependencies,
        dependents=dependents,
    )
    response = ai_client.invoke(prompt)
    content = str(response.content).strip()

    # 3. Cache write
    set_cached_explanation(
        organization_id=org_id,
        model=PINNED_MODEL,
        target_type="file",
        target=file_path,
        content_hash=content_hash,
        content=content,
        analysis_id=analysis_id,
        file_id=file_id,
        supabase_client=supabase_client,
    )

    return {
        "content": content,
        "cached": False,
        "model": PINNED_MODEL,
        "hash": content_hash,
    }


@traceable(name="explain_folder", run_type="chain")
def explain_folder_traced(
    analysis_id: str,
    folder_path: str,
    content_hash: str,
    files: list[dict[str, Any]],
    incoming_dependencies: list[str],
    outgoing_dependencies: list[str],
    organization_id: str | None = None,
    supabase_client: Client | None = None,
    bypass_cache: bool = False,
) -> dict[str, Any]:
    """Explain a folded folder. Cache read happens INSIDE the traced call."""
    org_id = organization_id or "default"
    # 1. The cache read happens inside the traced call unless bypassed
    if not bypass_cache:
        cached = get_cached_explanation(
            organization_id=org_id,
            model=PINNED_MODEL,
            target_type="folder",
            target=folder_path,
            content_hash=content_hash,
            analysis_id=analysis_id,
            supabase_client=supabase_client,
        )
        if cached is not None:
            return {
                "content": cached,
                "cached": True,
                "model": PINNED_MODEL,
                "hash": content_hash,
            }

    # 2. Cache miss: invoke pinned model
    prompt = build_folder_prompt(
        folder_path=folder_path,
        files=files,
        incoming_dependencies=incoming_dependencies,
        outgoing_dependencies=outgoing_dependencies,
    )
    response = ai_client.invoke(prompt)
    content = str(response.content).strip()

    # 3. Cache write
    set_cached_explanation(
        organization_id=org_id,
        model=PINNED_MODEL,
        target_type="folder",
        target=folder_path,
        content_hash=content_hash,
        content=content,
        analysis_id=analysis_id,
        supabase_client=supabase_client,
    )

    return {
        "content": content,
        "cached": False,
        "model": PINNED_MODEL,
        "hash": content_hash,
    }


@traceable(name="classify_file", run_type="chain")
def classify_file_traced(
    file_path: str,
    lines: int,
    imports: list[str],
    imported_by: list[str],
) -> str:
    """Classify a file strictly into one of the allowed non-structural roles."""
    prompt = build_classify_prompt(
        file_path=file_path,
        lines=lines,
        imports=imports,
        imported_by=imported_by,
    )
    response = ai_client.invoke(prompt)
    raw_role = str(response.content).strip().lower()

    for role in ALLOWED_NON_STRUCTURAL_ROLES:
        if role in raw_role:
            return role

    return "util"
