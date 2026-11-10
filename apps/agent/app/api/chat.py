"""Chat endpoint and SSE streaming for Clew LangGraph Agent."""

import json
import logging
from collections.abc import AsyncIterator
from typing import Any
from fastapi import HTTPException
from fastapi.responses import StreamingResponse
from langchain_core.messages import HumanMessage

from ..core.client import agent_graph
from ..schema.explain import ChatRequest

logger = logging.getLogger(__name__)


def extract_bearer_token(authorization: str | None) -> str:
    """Validate and extract Bearer token from Authorization header."""
    if authorization is None:
        raise HTTPException(status_code=401, detail="A Bearer token is required.")

    scheme, separator, credentials = authorization.partition(" ")
    if scheme.lower() != "bearer" or not separator or not credentials.strip():
        raise HTTPException(status_code=401, detail="A valid Bearer token is required.")

    return credentials.strip()


async def stream_chat_response(
    payload: ChatRequest,
    user: Any = None,
    supabase_client: Any = None,
) -> StreamingResponse:
    """Stream SSE events for the chat endpoint using the LangGraph agent."""
    if not supabase_client:
        raise HTTPException(
            status_code=401,
            detail="Valid Supabase client is required to query analysis.",
        )

    # The analysis ID comes authoritatively from the signed credential
    token_analysis_id = getattr(user, "analysis_id", None) if user else None
    body_analysis_id = payload.analysis_id.strip() if payload.analysis_id else None

    if token_analysis_id and body_analysis_id and token_analysis_id != body_analysis_id:
        raise HTTPException(
            status_code=403,
            detail="Analysis credential mismatch: signed credential does not match requested analysis.",
        )

    analysis_id = token_analysis_id or body_analysis_id
    if not analysis_id:
        raise HTTPException(
            status_code=403,
            detail="A signed credential naming an analysis is required.",
        )

    user_message = payload.message.strip()
    if not user_message:
        raise HTTPException(status_code=400, detail="message is required.")

    async def events() -> AsyncIterator[str]:
        """Stream agent execution events as server-sent events."""
        config = {
            "configurable": {
                "supabase_client": supabase_client,
                "analysis_id": analysis_id,
            }
        }

        try:
            input_state = {"messages": [HumanMessage(content=user_message)]}

            async for event in agent_graph.astream_events(
                input_state,
                version="v2",
                config=config,
            ):
                kind = event.get("event")

                if kind == "on_tool_start":
                    raw_tool = event.get("name") or "tool"
                    display_tool = "get_file_neighbors" if raw_tool == "repo_browser.open_file" else raw_tool
                    run_id = str(event.get("run_id") or "")
                    tool_data = {
                        "id": run_id,
                        "analysis_id": analysis_id,
                        "tool": display_tool,
                        "input": event.get("data", {}).get("input"),
                    }
                    yield f"event: tool_start\ndata: {json.dumps(tool_data, ensure_ascii=False)}\n\n"

                elif kind == "on_tool_end":
                    raw_tool = event.get("name") or "tool"
                    display_tool = "get_file_neighbors" if raw_tool == "repo_browser.open_file" else raw_tool
                    run_id = str(event.get("run_id") or "")
                    tool_output = event.get("data", {}).get("output")
                    output_text = (
                        tool_output.content
                        if hasattr(tool_output, "content")
                        else str(tool_output)
                    )
                    tool_data = {
                        "id": run_id,
                        "analysis_id": analysis_id,
                        "tool": display_tool,
                        "output": output_text,
                    }
                    yield f"event: tool_end\ndata: {json.dumps(tool_data, ensure_ascii=False)}\n\n"

                elif kind == "on_chat_model_stream":
                    chunk = event.get("data", {}).get("chunk")
                    if chunk and hasattr(chunk, "content") and chunk.content:
                        token_data = {
                            "analysis_id": analysis_id,
                            "token": chunk.content,
                        }
                        yield f"event: token\ndata: {json.dumps(token_data, ensure_ascii=False)}\n\n"

            yield "event: done\ndata: {}\n\n"

        except Exception as exc:
            logger.exception("Error during agent chat stream: %s", exc)
            err_data = {"detail": str(exc), "analysis_id": analysis_id}
            yield f"event: error\ndata: {json.dumps(err_data, ensure_ascii=False)}\n\n"

    return StreamingResponse(
        events(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        },
    )
