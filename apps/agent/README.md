# Clew Agent

FastAPI service for repository architecture explanations, classification, and question answering.

- Model client initialized in a dedicated module (`app/core/client.py`) with LangSmith tracing.
- Structured endpoints in `app/api/`: code explanations (`/api/explain`), file classification (`/api/classify`), health status (`/api/status`), and chat (`/api/chat`).
- Deterministic cache in `app/db/cache.py` scoped strictly to organization, pinned model, and content hash. Cache reads execute inside traced functions.

## Run

From the repository root, `npm run dev:agent` runs Uvicorn through `uv`. `npm run dev` starts the web and agent apps together. You can also run `uv sync` from `apps/agent` and then start Uvicorn there.
