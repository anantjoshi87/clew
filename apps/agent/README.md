# Clew Agent

FastAPI service with a compiled LangGraph placeholder. `POST /api/chat` accepts an `analysis_id` and `message`, requires a Bearer token, and streams SSE events. The current graph streams a placeholder response; it does not call a model or query Supabase yet.

## Run

From the repository root, `npm run dev:agent` runs Uvicorn through `uv`. `npm run dev` starts the web and agent apps together. You can also run `uv sync` from `apps/agent` and then start Uvicorn there.

The Supabase helper uses `SUPABASE_URL` and `SUPABASE_ANON_KEY` from `apps/agent/.env.local` when a graph node needs database access. The caller JWT stays out of graph state and stream events.

The previous Node calculator example is preserved in `reference/node-langgraph-calculator.ts`.
