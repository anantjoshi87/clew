import json
from collections.abc import AsyncIterator
from pathlib import Path
from typing import Annotated

from dotenv import load_dotenv
from fastapi import FastAPI, Header, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field

from .graph import stream_response

load_dotenv(Path(__file__).resolve().parents[1] / ".env.local")

app = FastAPI(title="Clew Agent")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["GET", "POST"],
    allow_headers=["Authorization", "Content-Type", "Accept"],
)


class ChatRequest(BaseModel):
    analysis_id: str = Field(min_length=1)
    message: str = Field(min_length=1)


def extract_bearer_token(authorization: str | None) -> str:
    if authorization is None:
        raise HTTPException(status_code=401, detail="A Bearer token is required.")

    scheme, separator, credentials = authorization.partition(" ")
    if scheme.lower() != "bearer" or not separator or not credentials.strip():
        raise HTTPException(status_code=401, detail="A valid Bearer token is required.")

    return credentials.strip()


@app.get("/health")
async def health() -> dict[str, str]:
    return {"status": "ok"}


@app.post("/api/chat")
async def chat(
    payload: ChatRequest,
    request: Request,
    authorization: Annotated[str | None, Header()] = None,
) -> StreamingResponse:
    access_token = extract_bearer_token(authorization)
    # Keep the caller JWT request-scoped; it must not enter graph state or the SSE stream.
    request.state.supabase_access_token = access_token

    async def events() -> AsyncIterator[str]:
        async for token in stream_response(payload.analysis_id, payload.message):
            event = json.dumps(
                {"analysis_id": payload.analysis_id, "token": token},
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
