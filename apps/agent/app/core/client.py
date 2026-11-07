"""Dedicated AI client and LangGraph agent initialization.

Constructs the model and LangGraph graph in one dedicated module so all
calls are consistently traced with LangSmith.
"""

import os
from langchain_groq import ChatGroq
from .config import PINNED_MODEL


def get_ai_client() -> ChatGroq:
    """Initialize and return the single pinned ChatGroq client."""
    api_key = os.getenv("GROQ_API_KEY")
    if not api_key:
        raise RuntimeError("GROQ_API_KEY must be configured in environment or .env.local")

    # Connect to Groq's completions endpoint
    return ChatGroq(
        api_key=api_key,
        model=PINNED_MODEL,
        temperature=0.0,
    )


ai_client = get_ai_client()


def get_agent_graph():
    """Initialize and return the compiled LangGraph agent graph."""
    from app.agent.graph import create_clew_agent

    return create_clew_agent(model=ai_client)


agent_graph = get_agent_graph()
