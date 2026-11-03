# Clew

Clew is an npm workspaces monorepo with a Next.js app in `apps/web` and a Python FastAPI + LangGraph service in `apps/agent`.

## Run locally

Install Node dependencies with `npm install`. The agent uses `uv`; run `uv sync` from `apps/agent` to prepare its environment. Then, from the repository root:

- `npm run dev` starts both apps.
- `npm run dev:web` starts the web app at `http://localhost:3000`.
- `npm run dev:agent` starts the agent API at `http://localhost:8000`.

The agent health endpoint is `GET /health`. Local configuration stays in each app's own `.env.local` file.
