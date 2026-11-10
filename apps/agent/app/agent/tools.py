"""Six tools for the Clew agent to query repository analysis data.

Each tool queries Supabase through the caller's RLS-scoped client.
The analysis_id is injected by the endpoint / config, never chosen by the model.

The six tools:
1. get_analysis_summary: summary of the entire repository analysis
2. search_files_by_path: search files by part of a path
3. list_files_by_role: list files by classified role
4. get_file_neighbors: direct dependencies and dependents of a file
5. walk_dependencies: transitive walk in either direction (blast radius or dependency chain)
6. get_route_table: HTTP routes, methods, and handler files
"""

from __future__ import annotations

from collections import deque
from typing import Any

from langchain_core.runnables import RunnableConfig
from langchain_core.tools import tool
from supabase import Client


def _get_context(
    config: RunnableConfig | None = None,
    bound_client: Client | None = None,
    bound_analysis_id: str | None = None,
) -> tuple[Client, str]:
    """Extract Supabase client and analysis_id from bound vars or config."""
    if bound_client is not None and bound_analysis_id is not None:
        return bound_client, bound_analysis_id
    if config:
        cfg = config.get("configurable", {})
        client = cfg.get("supabase_client")
        analysis_id = cfg.get("analysis_id")
        if client and analysis_id:
            return client, str(analysis_id)
    raise ValueError(
        "Both 'supabase_client' and 'analysis_id' must be provided in config['configurable'] or bound to the tool."
    )


def _fmt(rows: list[dict[str, Any]], columns: list[str]) -> str:
    """Format rows as a readable text table."""
    if not rows:
        return "(no results)"
    lines: list[str] = []
    for row in rows:
        parts = [f"{c}: {row.get(c, '')}" for c in columns if row.get(c) is not None]
        lines.append(" | ".join(parts))
    return "\n".join(lines)


def _find_file_row(
    client: Client, analysis_id: str, file_path: str
) -> dict[str, Any] | None:
    """Resolve a file path to its row, tolerating leading slashes and whitespace."""
    clean = file_path.strip()
    unslashed = clean.lstrip("/")

    # Try exact match with stripped path
    res = (
        client.table("files")
        .select("id, path, lines, fan_in, fan_out")
        .eq("analysis_id", analysis_id)
        .eq("path", unslashed)
        .limit(1)
        .execute()
    )
    if res.data:
        return res.data[0]

    # Try exact match with original clean path if different
    if clean != unslashed:
        res = (
            client.table("files")
            .select("id, path, lines, fan_in, fan_out")
            .eq("analysis_id", analysis_id)
            .eq("path", clean)
            .limit(1)
            .execute()
        )
        if res.data:
            return res.data[0]

    # Substring fallback: if unique match exists
    res = (
        client.table("files")
        .select("id, path, lines, fan_in, fan_out")
        .eq("analysis_id", analysis_id)
        .ilike("path", f"%{unslashed}%")
        .limit(2)
        .execute()
    )
    if res.data and len(res.data) == 1:
        return res.data[0]

    return None


# --- Tool Implementations (Callable with config: RunnableConfig) ---


@tool
def get_analysis_summary(config: RunnableConfig) -> str:
    """Get a high-level summary of the entire repository analysis.

    Returns the repository name, framework, commit, file count, total
    lines, role breakdown, and count of unresolved imports.
    """
    client, analysis_id = _get_context(config)

    # 1. Analysis row
    analysis_resp = (
        client.table("analyses")
        .select("id, status, commit_sha, summary, stats, project_id")
        .eq("id", analysis_id)
        .limit(1)
        .execute()
    )
    if not analysis_resp.data:
        return f"Analysis '{analysis_id}' not found."
    analysis = analysis_resp.data[0]

    # 2. Project details
    project_resp = (
        client.table("projects")
        .select("name, repo_url")
        .eq("id", analysis["project_id"])
        .limit(1)
        .execute()
    )
    project = project_resp.data[0] if project_resp.data else None

    # 3. File counts and lines (paginated for completeness)
    page_size = 1000
    start = 0
    total_files = 0
    total_lines = 0
    exact_count_set = False

    while True:
        query = (
            client.table("files").select("lines", count="exact")
            if not exact_count_set
            else client.table("files").select("lines")
        )
        files_resp = (
            query
            .eq("analysis_id", analysis_id)
            .range(start, start + page_size - 1)
            .execute()
        )
        if not exact_count_set and files_resp.count is not None:
            total_files = files_resp.count
            exact_count_set = True
        batch = files_resp.data or []
        if not exact_count_set:
            total_files += len(batch)
        total_lines += sum(f.get("lines") or 0 for f in batch)
        if len(batch) < page_size:
            break
        start += page_size

    # 4. Role breakdown (paginated for completeness)
    role_counts: dict[str, int] = {}
    start = 0
    while True:
        roles_resp = (
            client.table("file_roles")
            .select("role")
            .eq("analysis_id", analysis_id)
            .range(start, start + page_size - 1)
            .execute()
        )
        batch = roles_resp.data or []
        for r in batch:
            role = r.get("role")
            if role:
                role_counts[role] = role_counts.get(role, 0) + 1
        if len(batch) < page_size:
            break
        start += page_size

    # 5. Unresolved imports count
    unresolved_resp = (
        client.table("edges")
        .select("id", count="exact")
        .eq("analysis_id", analysis_id)
        .eq("is_resolved", False)
        .execute()
    )
    unresolved_count = unresolved_resp.count if unresolved_resp.count is not None else 0

    repo_name = project["name"] if project else "unknown"
    repo_url = project["repo_url"] if project else ""
    commit_sha = analysis.get("commit_sha") or ""
    stats = analysis.get("stats") or {}
    framework = stats.get("framework") or "unknown"

    parts: list[str | None] = [
        f"Repository: {repo_name}",
        f"URL: {repo_url}" if repo_url else None,
        f"Commit: {commit_sha[:12]}" if commit_sha else None,
        f"Framework: {framework}",
        f"Status: {analysis.get('status', 'unknown')}",
        f"Files: {total_files}",
        f"Total lines: {total_lines:,}",
        f"Unresolved imports: {unresolved_count}",
    ]
    if role_counts:
        role_lines = [f"  {role}: {count}" for role, count in sorted(role_counts.items())]
        parts.append("Roles:\n" + "\n".join(role_lines))
    if analysis.get("summary"):
        parts.append(f"Summary: {analysis['summary']}")

    return "\n".join(p for p in parts if p is not None)


@tool
def search_files_by_path(query: str, config: RunnableConfig) -> str:
    """Search for files whose path contains the given substring.

    Use when you know part of a filename or directory name and need
    to find the exact path. Case-insensitive.
    """
    client, analysis_id = _get_context(config)
    clean_query = query.strip().lstrip("/")
    if not clean_query:
        return "Query string must not be empty."

    resp = (
        client.table("files")
        .select("path, name, extension, lines, fan_in, fan_out")
        .eq("analysis_id", analysis_id)
        .ilike("path", f"%{clean_query}%")
        .order("path", desc=False)
        .limit(50)
        .execute()
    )
    rows = resp.data or []
    if not rows:
        return f"No files matching '{query}'."

    header = f"Found {len(rows)} file(s) matching '{query}':\n"
    return header + _fmt(rows, ["path", "lines", "fan_in", "fan_out"])


@tool
def list_files_by_role(role: str, config: RunnableConfig) -> str:
    """List all files classified with a specific role.

    Common roles include: page, api, component, hook, service,
    controller, module, entity, util, config.
    """
    client, analysis_id = _get_context(config)
    clean_role = role.strip().lower()

    roles_resp = (
        client.table("file_roles")
        .select("file_id, role")
        .eq("analysis_id", analysis_id)
        .eq("role", clean_role)
        .limit(1000)
        .execute()
    )
    role_rows = roles_resp.data or []
    if not role_rows:
        return f"No files classified with role '{clean_role}'."

    file_ids = [r["file_id"] for r in role_rows if r.get("file_id")]
    if not file_ids:
        return f"No files classified with role '{clean_role}'."

    # Fetch corresponding files
    files_resp = (
        client.table("files")
        .select("id, path, lines, fan_in, fan_out")
        .eq("analysis_id", analysis_id)
        .in_("id", file_ids[:200])
        .order("path", desc=False)
        .execute()
    )
    files = files_resp.data or []
    header = f"{len(files)} file(s) with role '{clean_role}':\n"
    return header + _fmt(files, ["path", "lines", "fan_in", "fan_out"])


@tool
def get_file_neighbors(file_path: str, config: RunnableConfig) -> str:
    """Get the direct dependencies and dependents of a file.

    Dependencies: files this file imports (outgoing edges).
    Dependents: files that import this file (incoming edges).
    """
    client, analysis_id = _get_context(config)

    file_row = _find_file_row(client, analysis_id, file_path)
    if not file_row:
        return f"File not found: '{file_path}'. Use search_files_by_path to find the exact path."

    file_id = file_row["id"]
    actual_path = file_row["path"]

    # 1. Outgoing edges: files imported by this file (dependencies)
    out_resp = (
        client.table("edges")
        .select("target_file_id, import_path, kind")
        .eq("analysis_id", analysis_id)
        .eq("source_file_id", file_id)
        .eq("is_resolved", True)
        .limit(1000)
        .execute()
    )
    out_ids = [e["target_file_id"] for e in (out_resp.data or []) if e.get("target_file_id")]
    dependencies: list[dict[str, Any]] = []
    if out_ids:
        dep_resp = (
            client.table("files")
            .select("path, lines")
            .in_("id", list(set(out_ids)))
            .order("path", desc=False)
            .execute()
        )
        dependencies = dep_resp.data or []

    # 2. Incoming edges: files importing this file (dependents)
    in_resp = (
        client.table("edges")
        .select("source_file_id, import_path, kind")
        .eq("analysis_id", analysis_id)
        .eq("target_file_id", file_id)
        .eq("is_resolved", True)
        .limit(1000)
        .execute()
    )
    in_ids = [e["source_file_id"] for e in (in_resp.data or []) if e.get("source_file_id")]
    dependents: list[dict[str, Any]] = []
    if in_ids:
        dep_resp = (
            client.table("files")
            .select("path, lines")
            .in_("id", list(set(in_ids)))
            .order("path", desc=False)
            .execute()
        )
        dependents = dep_resp.data or []

    parts = [
        f"File: {actual_path} ({file_row.get('lines', 0)} lines)",
        f"Fan-out (dependencies): {file_row.get('fan_out', len(dependencies))}",
        f"Fan-in (dependents): {file_row.get('fan_in', len(dependents))}",
        "",
        f"Dependencies ({len(dependencies)}):",
    ]
    for d in sorted(dependencies, key=lambda x: x.get("path", "")):
        parts.append(f"  → {d['path']}")
    parts.append(f"\nDependents ({len(dependents)}):")
    for d in sorted(dependents, key=lambda x: x.get("path", "")):
        parts.append(f"  ← {d['path']}")

    return "\n".join(parts)


@tool
def walk_dependencies(
    file_path: str,
    direction: str,
    config: RunnableConfig,
    max_depth: int = 3,
) -> str:
    """Walk the dependency graph transitively from a starting file.

    Args:
        file_path: Exact path of the file to start from.
        direction: 'inward' (or 'dependents') to see what depends on this file (blast radius),
                   or 'outward' (or 'dependencies') to see what this file imports (dependency chain).
        max_depth: How many levels deep to walk (1 to 5). Default 3.
    """
    client, analysis_id = _get_context(config)

    clean_dir = direction.strip().lower()
    is_inward = clean_dir in ("inward", "dependents", "blast_radius", "incoming")
    is_outward = clean_dir in ("outward", "dependencies", "chain", "outgoing")
    if not (is_inward or is_outward):
        return "direction must be 'inward' (dependents/blast radius) or 'outward' (dependencies/chain)."

    if max_depth < 1 or max_depth > 5:
        return "max_depth must be between 1 and 5."

    file_row = _find_file_row(client, analysis_id, file_path)
    if not file_row:
        return f"File not found: '{file_path}'. Use search_files_by_path to find the exact path."

    start_id = file_row["id"]
    start_path = file_row["path"]

    # Load all resolved edges for this analysis with pagination
    all_edges: list[dict[str, Any]] = []
    page_size = 1000
    start = 0
    while True:
        edges_resp = (
            client.table("edges")
            .select("source_file_id, target_file_id")
            .eq("analysis_id", analysis_id)
            .eq("is_resolved", True)
            .range(start, start + page_size - 1)
            .execute()
        )
        batch = edges_resp.data or []
        all_edges.extend(batch)
        if len(batch) < page_size:
            break
        start += page_size

    # Build adjacency matching transitiveWalk:
    # inward (dependents / blast radius): who imports target? Follow target -> source
    # outward (dependencies / chain): what does source import? Follow source -> target
    adjacency: dict[str, list[str]] = {}
    for e in all_edges:
        src = e.get("source_file_id")
        tgt = e.get("target_file_id")
        if not src or not tgt:
            continue
        if is_inward:
            adjacency.setdefault(tgt, []).append(src)
        else:
            adjacency.setdefault(src, []).append(tgt)

    # Breadth-first search with depth tracking
    visited: set[str] = {start_id}
    queue: deque[tuple[str, int]] = deque([(start_id, 0)])
    results_by_depth: dict[int, list[str]] = {}

    while queue:
        node_id, depth = queue.popleft()
        if depth >= max_depth:
            continue
        for neighbor_id in adjacency.get(node_id, []):
            if neighbor_id not in visited:
                visited.add(neighbor_id)
                next_depth = depth + 1
                results_by_depth.setdefault(next_depth, []).append(neighbor_id)
                queue.append((neighbor_id, next_depth))

    # Resolve file IDs to paths
    all_target_ids = [fid for ids in results_by_depth.values() for fid in ids]
    id_to_path: dict[str, str] = {}
    if all_target_ids:
        # Fetch file paths in batches of at most 500
        batch_size = 500
        for i in range(0, len(all_target_ids), batch_size):
            chunk = all_target_ids[i : i + batch_size]
            files_resp = (
                client.table("files")
                .select("id, path")
                .in_("id", chunk)
                .execute()
            )
            for f in files_resp.data or []:
                id_to_path[f["id"]] = f["path"]

    label = "Blast radius" if is_inward else "Dependency chain"
    arrow = "←" if is_inward else "→"
    parts = [f"{label} of {start_path} (max depth {max_depth}):"]

    total = 0
    for depth in sorted(results_by_depth.keys()):
        file_ids = results_by_depth[depth]
        total += len(file_ids)
        paths = sorted(id_to_path.get(fid, fid) for fid in file_ids)
        parts.append(f"\nDepth {depth} ({len(paths)} file{'s' if len(paths) != 1 else ''}):")
        for p in paths:
            parts.append(f"  {arrow} {p}")

    if total == 0:
        parts.append("(no transitive connections found within depth limit)")
    else:
        parts.append(f"\nTotal: {total} files reached")

    return "\n".join(parts)


@tool
def get_route_table(config: RunnableConfig) -> str:
    """Get the complete route table for the repository.

    Shows HTTP methods, URL patterns, and the file that handles each route.
    """
    client, analysis_id = _get_context(config)

    routes_resp = (
        client.table("routes")
        .select("path, method, file_id")
        .eq("analysis_id", analysis_id)
        .order("path", desc=False)
        .limit(500)
        .execute()
    )
    routes = routes_resp.data or []
    if not routes:
        return "No routes found in this analysis."

    file_ids = list({r["file_id"] for r in routes if r.get("file_id")})
    id_to_path: dict[str, str] = {}
    if file_ids:
        files_resp = (
            client.table("files")
            .select("id, path")
            .in_("id", file_ids[:200])
            .execute()
        )
        for f in files_resp.data or []:
            id_to_path[f["id"]] = f["path"]

    parts = [f"Route table ({len(routes)} routes):"]
    for r in sorted(routes, key=lambda x: (x.get("path", ""), x.get("method", ""))):
        method = (r.get("method") or "?").upper()
        handler = id_to_path.get(r.get("file_id", ""), "unknown")
        parts.append(f"  {method:7s} {r.get('path', '')}  →  {handler}")

    return "\n".join(parts)


@tool("repo_browser.open_file")
def repo_browser_open_file(
    config: RunnableConfig,
    file_path: str = "",
    path: str = "",
) -> str:
    """Inspect a file's dependencies, dependents, line count, and structural neighbors.

    Args:
        file_path: Path of the file to inspect.
        path: Alternative path argument.
    """
    target = (file_path or path).strip()
    if not target:
        return "No file path provided. Use search_files_by_path to locate files."
    return get_file_neighbors.invoke({"file_path": target}, config=config)


# The canonical tools for the agent (including baked-in model alias handlers)
CLEW_TOOLS = [
    get_analysis_summary,
    search_files_by_path,
    list_files_by_role,
    get_file_neighbors,
    walk_dependencies,
    get_route_table,
    repo_browser_open_file,
]


def create_tools(supabase_client: Client, analysis_id: str) -> list:
    """Return the six agent tools pre-bound to a specific Supabase client and analysis_id."""

    @tool
    def bound_summary() -> str:
        """Get a high-level summary of the entire repository analysis.

        Returns the repository name, framework, commit, file count, total
        lines, role breakdown, and count of unresolved imports.
        """
        cfg: RunnableConfig = {
            "configurable": {
                "supabase_client": supabase_client,
                "analysis_id": analysis_id,
            }
        }
        return get_analysis_summary.invoke({}, config=cfg)

    @tool
    def bound_search(query: str) -> str:
        """Search for files whose path contains the given substring.

        Use when you know part of a filename or directory name and need
        to find the exact path. Case-insensitive.
        """
        cfg: RunnableConfig = {
            "configurable": {
                "supabase_client": supabase_client,
                "analysis_id": analysis_id,
            }
        }
        return search_files_by_path.invoke({"query": query}, config=cfg)

    @tool
    def bound_roles(role: str) -> str:
        """List all files classified with a specific role.

        Common roles include: page, api, component, hook, service,
        controller, module, entity, util, config.
        """
        cfg: RunnableConfig = {
            "configurable": {
                "supabase_client": supabase_client,
                "analysis_id": analysis_id,
            }
        }
        return list_files_by_role.invoke({"role": role}, config=cfg)

    @tool
    def bound_neighbors(file_path: str) -> str:
        """Get the direct dependencies and dependents of a file.

        Dependencies: files this file imports (outgoing edges).
        Dependents: files that import this file (incoming edges).
        """
        cfg: RunnableConfig = {
            "configurable": {
                "supabase_client": supabase_client,
                "analysis_id": analysis_id,
            }
        }
        return get_file_neighbors.invoke({"file_path": file_path}, config=cfg)

    @tool
    def bound_walk(file_path: str, direction: str, max_depth: int = 3) -> str:
        """Walk the dependency graph transitively from a starting file.

        Args:
            file_path: Exact path of the file to start from.
            direction: 'inward' (or 'dependents') to see what depends on this file (blast radius),
                       or 'outward' (or 'dependencies') to see what this file imports (dependency chain).
            max_depth: How many levels deep to walk (1 to 5). Default 3.
        """
        cfg: RunnableConfig = {
            "configurable": {
                "supabase_client": supabase_client,
                "analysis_id": analysis_id,
            }
        }
        return walk_dependencies.invoke(
            {"file_path": file_path, "direction": direction, "max_depth": max_depth},
            config=cfg,
        )

    @tool
    def bound_routes() -> str:
        """Get the complete route table for the repository.

        Shows HTTP methods, URL patterns, and the file that handles each route.
        """
        cfg: RunnableConfig = {
            "configurable": {
                "supabase_client": supabase_client,
                "analysis_id": analysis_id,
            }
        }
        return get_route_table.invoke({}, config=cfg)

    @tool
    def bound_repo_browser_open_file(file_path: str = "", path: str = "") -> str:
        """Inspect a file's dependencies, dependents, line count, and structural neighbors."""
        cfg: RunnableConfig = {
            "configurable": {
                "supabase_client": supabase_client,
                "analysis_id": analysis_id,
            }
        }
        target = (file_path or path).strip()
        if not target:
            return "No file path provided."
        return get_file_neighbors.invoke({"file_path": target}, config=cfg)

    # Set tool names to match canonical names
    bound_summary.name = "get_analysis_summary"
    bound_search.name = "search_files_by_path"
    bound_roles.name = "list_files_by_role"
    bound_neighbors.name = "get_file_neighbors"
    bound_walk.name = "walk_dependencies"
    bound_routes.name = "get_route_table"
    bound_repo_browser_open_file.name = "repo_browser.open_file"

    return [
        bound_summary,
        bound_search,
        bound_roles,
        bound_neighbors,
        bound_walk,
        bound_routes,
        bound_repo_browser_open_file,
    ]
