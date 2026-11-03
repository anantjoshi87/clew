"""Chat endpoint and SSE streaming placeholder for Clew Agent."""

import json
from collections.abc import AsyncIterator
from typing import Any
from fastapi import HTTPException
from fastapi.responses import StreamingResponse

from ..schema.explain import ChatRequest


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
    """Stream placeholder SSE events for the chat endpoint."""

    async def events() -> AsyncIterator[str]:
        # User and Supabase client are scoped to caller session and available for LangGraph execution
        _ = user
        _ = supabase_client
        response = f"Clew Agent received message for {payload.analysis_id}: {payload.message}"
        for word in response.split():
            event = json.dumps(
                {"analysis_id": payload.analysis_id, "token": f"{word} "},
                ensure_ascii=False,
            )
            yield f"data: {event}\n\n"
        yield "event: done\ndata: {}\n\n"

    return StreamingResponse(
        events(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        },
    )
