from collections.abc import AsyncIterator

from langgraph.config import get_stream_writer
from langgraph.graph import END, START, StateGraph
from pydantic import BaseModel, Field


class ChatState(BaseModel):
    analysis_id: str = Field(min_length=1)
    message: str = Field(min_length=1)
    response: str = ""


def placeholder_response(state: ChatState) -> dict[str, str]:
    """Emit a placeholder response in chunks until the model node is added."""
    response = f"Agent scaffold received your message for analysis {state.analysis_id}: {state.message}"
    writer = get_stream_writer()
    for word in response.split():
        writer({"token": f"{word} "})
    return {"response": response}


graph = (
    StateGraph(ChatState)
    .add_node("placeholder_response", placeholder_response)
    .add_edge(START, "placeholder_response")
    .add_edge("placeholder_response", END)
    .compile()
)


async def stream_response(analysis_id: str, message: str) -> AsyncIterator[str]:
    state = ChatState(analysis_id=analysis_id, message=message)
    async for part in graph.astream(state, stream_mode="custom", version="v2"):
        if part["type"] == "custom":
            yield part["data"]["token"]
