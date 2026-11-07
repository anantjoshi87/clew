"""Unified environment loader for Clew agent and standalone scripts.

Loads .env.local from apps/agent, apps/web, and the repository root so
scripts running outside the web app or agent service have access to the exact
same environment (Supabase, Groq, LangSmith, Clerk).
"""

import os
from pathlib import Path
from dotenv import load_dotenv


def find_repo_root(start_path: Path | None = None) -> Path:
    """Find the monorepo root by locating the directory containing apps/web and apps/agent."""
    current = (start_path or Path(__file__)).resolve()
    for parent in [current, *current.parents]:
        if (parent / "apps" / "web").is_dir() and (parent / "apps" / "agent").is_dir():
            return parent
        if (parent / "package.json").is_file() and (parent / "AGENTS.md").is_file():
            return parent
    # Fallback to 3 levels up from this file
    return Path(__file__).resolve().parents[3]


def load_environment(override: bool = False) -> dict[str, str]:
    """Load environment variables from apps/agent, apps/web, and root .env.local files.

    Returns a dict summarizing configured environment variables.
    """
    root = find_repo_root()
    env_paths = [
        root / "apps" / "agent" / ".env.local",
        root / "apps" / "web" / ".env.local",
        root / ".env.local",
        root / ".env",
    ]

    loaded_from: list[str] = []
    for env_path in env_paths:
        if env_path.is_file():
            load_dotenv(env_path, override=override)
            loaded_from.append(str(env_path))

    return {
        "loaded_from": ", ".join(loaded_from),
        "GROQ_API_KEY": "set" if os.getenv("GROQ_API_KEY") else "missing",
        "LANGSMITH_TRACING": os.getenv("LANGSMITH_TRACING", "false"),
        "LANGSMITH_ENDPOINT": os.getenv("LANGSMITH_ENDPOINT", "default"),
        "LANGSMITH_API_KEY": "set" if os.getenv("LANGSMITH_API_KEY") else "missing",
        "NEXT_PUBLIC_SUPABASE_URL": "set" if os.getenv("NEXT_PUBLIC_SUPABASE_URL") else "missing",
        "SUPABASE_SECRET_KEY": "set" if os.getenv("SUPABASE_SECRET_KEY") else "missing",
        "SUPABASE_JWT_SECRET": "set" if os.getenv("SUPABASE_JWT_SECRET") else "missing",
    }


# Auto-load on import
_env_summary = load_environment()


if __name__ == "__main__":
    print("Clew environment loaded:")
    for k, v in _env_summary.items():
        print(f"  {k}: {v}")

