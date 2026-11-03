"""Agent configuration and model pinning.

Model versions are pinned exactly, never to a moving alias.
Re-pinning a model version invalidates its cache automatically because
the model name forms the prefix of every cache key.
"""

import os
from pathlib import Path
from dotenv import load_dotenv

# Load agent environment configuration
load_dotenv(Path(__file__).resolve().parents[2] / ".env.local")

# Pinned model version: never a moving alias
PINNED_MODEL = "openai/gpt-oss-120b"

# Allowed roles for AI classification (Phase 10: non-structural only)
ALLOWED_NON_STRUCTURAL_ROLES: frozenset[str] = frozenset(
    {"service", "repository", "model", "util", "config", "component", "hook"}
)


def is_tracing_configured() -> bool:
    """Return whether LangSmith tracing is active and an API key is present.

    If unconfigured, calls still succeed without tracing.
    """
    has_tracing = os.getenv("LANGSMITH_TRACING", "").lower() in ("true", "1")
    has_key = bool(os.getenv("LANGSMITH_API_KEY"))
    return has_tracing and has_key

