"""Explanation and classification logic wrapped with LangSmith tracing.

The cache read occurs INSIDE the traced call so that cache hits appear
in LangSmith traces as recorded runs containing zero model calls and zero tokens.
"""

import asyncio
import logging
from collections.abc import AsyncIterator
from typing import Any
from langsmith import traceable
from langsmith.run_helpers import get_current_run_tree
from supabase import Client

from ..core.client import ai_client
from ..core.config import ALLOWED_NON_STRUCTURAL_ROLES, PINNED_MODEL, is_tracing_configured
from ..db.cache import get_cached_explanation, set_cached_explanation
from ..evals.invented_paths import evaluate_live_explanation

logger = logging.getLogger(__name__)

FOLDER_PROMPT_LIMIT = 25


def get_repo_name_sync(
    analysis_id: str,
    supabase_client: Client | None,
    provided_repo_name: str | None,
) -> str:
    """Synchronously resolve repository name from payload or fetch from analyses table."""
    if provided_repo_name and provided_repo_name.strip():
        return provided_repo_name.strip()
    if supabase_client and analysis_id and analysis_id != "default":
        try:
            res = (
                supabase_client.from_("analyses")
                .select("projects(name, repo_url)")
                .eq("id", analysis_id)
                .limit(1)
                .execute()
            )
            if res.data and len(res.data) > 0:
                proj = res.data[0].get("projects") or {}
                name = proj.get("name") or proj.get("repo_url")
                if name:
                    return str(name).strip()
        except Exception:
            logger.exception("Failed to look up repository name for analysis %s", analysis_id)
    return "repository"


async def get_repo_name(
    analysis_id: str,
    supabase_client: Client | None,
    provided_repo_name: str | None,
) -> str:
    """Resolve repository name, delegating the synchronous lookup to a worker thread."""
    return await asyncio.to_thread(
        get_repo_name_sync, analysis_id, supabase_client, provided_repo_name
    )


def build_file_prompt(
    file_path: str,
    lines: int,
    role: str | None,
    dependencies: list[str],
    dependents: list[str],
    repo_name: str = "repository",
) -> str:
    """Build prompt for explaining a file within the context of its real neighbours."""
    deps_formatted = "\n".join(f"- {d}" for d in dependencies) if dependencies else "(none)"
    dep_by_formatted = "\n".join(f"- {d}" for d in dependents) if dependents else "(none)"

    return f"""You are explaining a file or folder inside the target GitHub repository `{repo_name}`.
Explain what the target file does strictly in the context of its real neighbours (the files it imports and the files that import it).

Formatting & grounding rules:
- Format in 1-2 dense, readable paragraphs.
- Permitted formatting: inline code (e.g. `path/to/file.tsx`), bold (e.g. **important**), and bullet lists (e.g. - item).
- Absolutely NO headings (#, ##, ###). The pane is narrow and headings break prose into fragments.
- No stray backticks, asterisks, or hash symbols.
- Every file path you reference MUST be wrapped in single backticks (`path/to/file.tsx`) and MUST include its exact full path and file extension (`.ts`, `.tsx`, `.js`, etc.) exactly as listed in the provided files/neighbors list. Never strip file extensions and never bold file paths.
- Only describe relationships present in the provided files and import edges. Never claim a config file points to a file unless an explicit import edge exists between them in the input.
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
    repo_name: str = "repository",
) -> str:
    """Build prompt for explaining a folded folder as an architectural module."""
    files_summary = "\n".join(
        f"- {f.get('path', f.get('relativePath', 'file'))} (role: {f.get('role', 'none')})"
        for f in files[:FOLDER_PROMPT_LIMIT]
    )
    in_summary = (
        "\n".join(f"- {d}" for d in incoming_dependencies[:FOLDER_PROMPT_LIMIT])
        if incoming_dependencies
        else "(none)"
    )
    out_summary = (
        "\n".join(f"- {d}" for d in outgoing_dependencies[:FOLDER_PROMPT_LIMIT])
        if outgoing_dependencies
        else "(none)"
    )

    return f"""You are explaining a file or folder inside the target GitHub repository `{repo_name}`.
Explain this folded folder: what is in here, and why does so much point at it.
Your answer must be about the folder as a coherent architectural module, NOT a summary of one file in it.

Formatting & grounding rules:
- Format in 1-2 dense, readable paragraphs.
- Permitted formatting: inline code (e.g. `path/to/file.tsx`), bold (e.g. **core module**), and bullet lists (e.g. - item).
- Absolutely NO headings (#, ##, ###).
- No stray backticks, asterisks, or hash symbols.
- Every file path you reference MUST be wrapped in single backticks (`path/to/file.tsx`) and MUST include its exact full path and file extension (`.ts`, `.tsx`, `.js`, etc.) exactly as listed in the provided files/neighbors list. Never strip file extensions and never bold file paths.
- Only describe relationships present in the provided files and import edges. Never claim a config file points to a file unless an explicit import edge exists between them in the input.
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
    return f"""Assign a single role to this file based on its path and imports.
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
async def explain_file_stream(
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
    repo_name: str | None = None,
) -> AsyncIterator[dict[str, Any]]:
    """Explain a file with SSE streaming. Cache read happens INSIDE the traced call."""
    org_id = organization_id or "default"

    # 1. The cache read happens inside the traced call unless bypassed
    if not bypass_cache:
        cached = await asyncio.to_thread(
            get_cached_explanation,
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
            yield {
                "event": "cached",
                "data": {
                    "token": cached,
                    "content": cached,
                    "cached": True,
                    "model": PINNED_MODEL,
                    "hash": content_hash,
                    "traced": is_tracing_configured(),
                    "is_stale": False,
                },
            }
            return

    # 2. Cache miss: stream from model inside traced context
    target_repo = await get_repo_name(analysis_id, supabase_client, repo_name)
    prompt = build_file_prompt(
        file_path=file_path,
        lines=lines,
        role=role,
        dependencies=dependencies,
        dependents=dependents,
        repo_name=target_repo,
    )
    accumulated: list[str] = []
    async for chunk in ai_client.astream(prompt):
        text = str(chunk.content) if chunk.content else ""
        if text:
            accumulated.append(text)
            yield {
                "event": "token",
                "data": {"token": text},
            }

    full_content = "".join(accumulated).strip()

    # 3. Live evaluation against exact paths shown to the model
    run_tree = get_current_run_tree()
    run_id = str(run_tree.id) if run_tree else None
    eval_result = await asyncio.to_thread(
        evaluate_live_explanation,
        full_content,
        [file_path, *dependencies, *dependents],
        run_id=run_id,
    )

    # 4. Cache write — only when content was produced
    if full_content:
        await asyncio.to_thread(
            set_cached_explanation,
            organization_id=org_id,
            model=PINNED_MODEL,
            target_type="file",
            target=file_path,
            content_hash=content_hash,
            content=full_content,
            analysis_id=analysis_id,
            file_id=file_id,
            supabase_client=supabase_client,
        )

    yield {
        "event": "meta",
        "data": {
            "cached": False,
            "model": PINNED_MODEL,
            "hash": content_hash,
            "traced": is_tracing_configured(),
            "is_stale": False,
            "invented_paths_score": eval_result.score,
            "invented_paths": eval_result.invented_paths,
        },
    }


@traceable(name="explain_folder", run_type="chain")
async def explain_folder_stream(
    analysis_id: str,
    folder_path: str,
    content_hash: str,
    files: list[dict[str, Any]],
    incoming_dependencies: list[str],
    outgoing_dependencies: list[str],
    organization_id: str | None = None,
    supabase_client: Client | None = None,
    bypass_cache: bool = False,
    repo_name: str | None = None,
) -> AsyncIterator[dict[str, Any]]:
    """Explain a folded folder with SSE streaming. Cache read happens INSIDE the traced call."""
    org_id = organization_id or "default"

    # 1. The cache read happens inside the traced call unless bypassed
    if not bypass_cache:
        cached = await asyncio.to_thread(
            get_cached_explanation,
            organization_id=org_id,
            model=PINNED_MODEL,
            target_type="folder",
            target=folder_path,
            content_hash=content_hash,
            analysis_id=analysis_id,
            supabase_client=supabase_client,
        )
        if cached is not None:
            yield {
                "event": "cached",
                "data": {
                    "token": cached,
                    "content": cached,
                    "cached": True,
                    "model": PINNED_MODEL,
                    "hash": content_hash,
                    "traced": is_tracing_configured(),
                    "is_stale": False,
                },
            }
            return

    # 2. Cache miss: stream from model inside traced context
    target_repo = await get_repo_name(analysis_id, supabase_client, repo_name)
    prompt = build_folder_prompt(
        folder_path=folder_path,
        files=files,
        incoming_dependencies=incoming_dependencies,
        outgoing_dependencies=outgoing_dependencies,
        repo_name=target_repo,
    )
    accumulated: list[str] = []
    async for chunk in ai_client.astream(prompt):
        text = str(chunk.content) if chunk.content else ""
        if text:
            accumulated.append(text)
            yield {
                "event": "token",
                "data": {"token": text},
            }

    full_content = "".join(accumulated).strip()

    # 3. Live evaluation against exact paths shown to the model
    run_tree = get_current_run_tree()
    run_id = str(run_tree.id) if run_tree else None
    folder_files = [
        f.get("path", f.get("relativePath", ""))
        for f in files[:FOLDER_PROMPT_LIMIT]
    ]
    eval_paths = [
        folder_path,
        *folder_files,
        *incoming_dependencies[:FOLDER_PROMPT_LIMIT],
        *outgoing_dependencies[:FOLDER_PROMPT_LIMIT],
    ]
    eval_result = await asyncio.to_thread(
        evaluate_live_explanation,
        full_content,
        eval_paths,
        run_id=run_id,
    )

    # 4. Cache write — only when content was produced
    if full_content:
        await asyncio.to_thread(
            set_cached_explanation,
            organization_id=org_id,
            model=PINNED_MODEL,
            target_type="folder",
            target=folder_path,
            content_hash=content_hash,
            content=full_content,
            analysis_id=analysis_id,
            supabase_client=supabase_client,
        )

    yield {
        "event": "meta",
        "data": {
            "cached": False,
            "model": PINNED_MODEL,
            "hash": content_hash,
            "traced": is_tracing_configured(),
            "is_stale": False,
            "invented_paths_score": eval_result.score,
            "invented_paths": eval_result.invented_paths,
        },
    }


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
    repo_name: str | None = None,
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
    target_repo = get_repo_name_sync(analysis_id, supabase_client, repo_name)
    prompt = build_file_prompt(
        file_path=file_path,
        lines=lines,
        role=role,
        dependencies=dependencies,
        dependents=dependents,
        repo_name=target_repo,
    )
    response = ai_client.invoke(prompt)
    content = str(response.content).strip()

    # 3. Live evaluation against exact paths shown to the model
    run_tree = get_current_run_tree()
    run_id = str(run_tree.id) if run_tree else None
    eval_result = evaluate_live_explanation(
        content,
        [file_path, *dependencies, *dependents],
        run_id=run_id,
    )

    # 4. Cache write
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
        "invented_paths_score": eval_result.score,
        "invented_paths": eval_result.invented_paths,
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
    repo_name: str | None = None,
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
    target_repo = get_repo_name_sync(analysis_id, supabase_client, repo_name)
    prompt = build_folder_prompt(
        folder_path=folder_path,
        files=files,
        incoming_dependencies=incoming_dependencies,
        outgoing_dependencies=outgoing_dependencies,
        repo_name=target_repo,
    )
    response = ai_client.invoke(prompt)
    content = str(response.content).strip()

    # 3. Live evaluation against exact paths shown to the model
    run_tree = get_current_run_tree()
    run_id = str(run_tree.id) if run_tree else None
    folder_files = [
        f.get("path", f.get("relativePath", ""))
        for f in files[:FOLDER_PROMPT_LIMIT]
    ]
    eval_paths = [
        folder_path,
        *folder_files,
        *incoming_dependencies[:FOLDER_PROMPT_LIMIT],
        *outgoing_dependencies[:FOLDER_PROMPT_LIMIT],
    ]
    eval_result = evaluate_live_explanation(
        content,
        eval_paths,
        run_id=run_id,
    )

    # 4. Cache write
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
        "invented_paths_score": eval_result.score,
        "invented_paths": eval_result.invented_paths,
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
