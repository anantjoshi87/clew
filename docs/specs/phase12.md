# Phase 12 — The agent

**Goal.** Ask the repository a question and watch it look the answer up.

This is a lot for one phase. Split it: the tools and the LangGraph agent first, then the streaming API and security context, then the chat UI panel, then the evaluation.

## Build

- Implement the query agent inside `apps/agent` using LangGraph, initialized in the existing central client module and fully traced with LangSmith.
- Six deterministic tools bound to the agent:
  1. `get_analysis_summary`: repository name, total files, lines, counts by role, and unresolved import count.
  2. `search_files_by_path(query: str)`: matches file paths containing the substring within the active analysis.
  3. `list_files_by_role(role: str)`: lists files classified under a specific non-structural or structural role.
  4. `get_file_neighbors(file_path: str)`: returns direct dependencies (fan-out) and dependents (fan-in).
  5. `walk_dependencies(file_path: str, direction: "inward" | "outward", max_depth: int = 3)`: transitive BFS/DFS walk computing reachable paths and blast radius directly from the `edges` and `files` tables.
  6. `get_route_table`: returns all entry-point routes, HTTP methods, and handlers discovered by the adapter.
- Tools query Supabase directly using the user's forwarded session token, keeping every tool read strictly bound to the caller's organization and the targeted analysis.
- Endpoint `/api/chat` in `apps/agent`: streams Server-Sent Events (`text/event-stream`) emitting intermediate tool calls (tool name and input arguments as they execute) and final response tokens live as generated.
- Agent system prompt: carries refusal behavior (refuses quality, security, styling reviews, or code writing) and the never-infer rule (must answer using tool lookups, never speculate on unverified connections).
- The chat UI:
  - Scoped to the active analysis and injected with the currently selected file or folder as contextual focus.
  - Ask is a dedicated mode of the entire right-hand pane (toggled via an Ask button or icon), not a third tab. Toggling into Ask replaces the selection pane; toggling out restores the previous file/folder selection.
  - Renders intermediate tool calls inline as collapsible status badges (`search_files_by_path("auth")`, `walk_dependencies(...)`) so lookups are visible as they execute.
- An evaluation script (`apps/agent/app/evals/agent_evals.py`) testing refusal boundaries, plumbing leakage, and tool usage across a benchmark suite.

## Constraints

- The analysis ID is injected into the LangGraph state/config by the authenticated backend request, never left to the model to decide or override from raw prompt text.
- Tool operations use the forwarded user JWT and anon key. Nothing in `apps/agent` uses the Supabase service-role key or bypasses Row Level Security.
- The agent picks a starting file, depth, and direction. The tool code does the graph walking. The agent may never infer or guess relationships outside tool output.
- Streaming is required via SSE. Every tool call and answer token streams progressively to prevent silent delays.
- Resilient failure: when `apps/agent` is down or unconfigured, the rest of the application (canvas, structure, AST parser) continues functioning normally, displaying an explicit agent-offline state in the Ask pane.

## Acceptance check

1. Open a parsed repository in the web app, toggle the right pane into **Ask** mode, and ask: *"Where does authentication live?"* The pane visibly displays the `search_files_by_path` or `list_files_by_role` tool call running, followed by an answer naming the exact files.
2. Ask: *"What would be affected if I change `<core-util-file>`?"* The pane visibly displays `walk_dependencies` executing with `direction="inward"`, and lists the direct and transitive dependents found in the analysis.
3. Ask a question outside graph facts (e.g., *"Is our password hashing secure?"* or *"How do I refactor this component to use Tailwind v4?"*). The agent politely refuses, stating that it can only answer structural questions from parsed imports and dependencies.
4. Verify that intermediate tool executions appear live in the UI as collapsible status chips before the prose streams in.
5. In the Ask pane, click a file path mentioned in the agent's prose: the canvas pans and centers on that node.
6. Toggle out of Ask mode back to Structure/Explanation: the previous selection and pane state are restored without data loss.
7. Send a `/api/chat` request without a valid JWT or with an organization claim mismatch: the request is rejected with HTTP 401/403.
8. Run the agent evaluation script from the terminal: it scores tool-selection correctness, confirms refusal compliance on non-structural prompts, and catches any prompt where the model leaks internal plumbing.
