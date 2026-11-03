"""Dedicated AI client initialization.

Constructs the model in one place so all calls are consistently traced.
"""

import os
from langchain_groq import ChatGroq
from .config import PINNED_MODEL


def get_ai_client() -> ChatGroq:
    """Initialize and return the single pinned ChatOpenAI client."""
    api_key = os.getenv("GROQ_API_KEY")
    if not api_key:
        raise RuntimeError("GROQ_API_KEY must be configured in environment or .env.local")

    # Connect to Groq's OpenAI-compatible completions endpoint
    return ChatGroq(
        api_key=api_key,
        model=PINNED_MODEL,
        temperature=0.0,
    )


ai_client = get_ai_client()

