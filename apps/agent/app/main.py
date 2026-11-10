"""FastAPI service entry point for Clew Agent.

Exposes authenticated endpoints for code explanation, classification,
service status reporting, and chat.
"""

import logging
from collections.abc import AsyncIterator
import json
from fastapi import Depends, FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse

from .api.chat import stream_chat_response
from .api.explain import (
    classify_file_traced,
    explain_file_stream,
    explain_file_traced,
    explain_folder_stream,
    explain_folder_traced,
)
from .auth import AuthenticatedUser, verify_session
from .core.config import PINNED_MODEL, is_tracing_configured
from .schema.explain import (
    ChatRequest,
    ClassifyRequest,
    ClassifyResponse,
    ExplainRequest,
    ExplainResponse,
    StatusResponse,
)
from .supabase_client import get_supabase_client

logger = logging.getLogger(__name__)

app = FastAPI(title="Clew Agent")

# Allow requests from the web frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type", "Accept", "X-Analysis-Credential"],
)


@app.get("/health", response_model=StatusResponse)
@app.get("/api/status", response_model=StatusResponse)
async def status() -> StatusResponse:
    """Expose service health, pinned model, and tracing configuration status."""
    return StatusResponse(
        status="ok",
        model=PINNED_MODEL,
        tracing_active=is_tracing_configured(),
    )


@app.post("/api/explain")
async def explain(
    payload: ExplainRequest,
    user: AuthenticatedUser = Depends(verify_session),
) -> StreamingResponse:
    """Explain a file or folded folder via Server-Sent Events.

    The cache read happens strictly inside the traced call.
    On a cache hit: emits the cached content in a single SSE event and closes (0 model tokens).
    On a cache miss: streams tokens via llm.astream inside traced context,
    accumulates full text, writes to database cache, and sends final metadata event.
    """
    sb_client = get_supabase_client(user)

    async def event_generator() -> AsyncIterator[str]:
        """Generate SSE events from the explanation stream."""
        if payload.type == "folder":
            folder_path = payload.folder_path or payload.file_path or "(root)"
            stream = explain_folder_stream(
                analysis_id=payload.analysis_id,
                folder_path=folder_path,
                content_hash=payload.content_hash,
                files=payload.files,
                incoming_dependencies=payload.incoming_dependencies,
                outgoing_dependencies=payload.outgoing_dependencies,
                organization_id=user.org_id,
                supabase_client=sb_client,
                bypass_cache=payload.bypass_cache,
                repo_name=payload.repo_name,
            )
        else:
            file_path = payload.file_path or payload.folder_path or "file"
            stream = explain_file_stream(
                analysis_id=payload.analysis_id,
                file_path=file_path,
                content_hash=payload.content_hash,
                lines=payload.lines,
                role=payload.role,
                dependencies=payload.dependencies,
                dependents=payload.dependents,
                file_id=payload.file_id,
                organization_id=user.org_id,
                supabase_client=sb_client,
                bypass_cache=payload.bypass_cache,
                repo_name=payload.repo_name,
            )

        try:
            async for item in stream:
                event_name = item.get("event", "message")
                data_str = json.dumps(item.get("data", {}), ensure_ascii=False)
                yield f"event: {event_name}\ndata: {data_str}\n\n"

            yield "event: done\ndata: {}\n\n"
        except Exception as exc:
            logger.exception("Error during explanation stream: %s", exc)
            error_data = json.dumps({"detail": str(exc)}, ensure_ascii=False)
            yield f"event: error\ndata: {error_data}\n\n"

    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        },
    )


@app.post("/api/classify", response_model=ClassifyResponse)
def classify(
    payload: ClassifyRequest,
    user: AuthenticatedUser = Depends(verify_session),
) -> ClassifyResponse:
    """Classify a file no adapter matched into an allowed non-structural role.

    Requires incoming valid organization session token.
    """
    _ = user
    role = classify_file_traced(
        file_path=payload.file_path,
        lines=payload.lines,
        imports=payload.imports,
        imported_by=payload.imported_by,
    )
    return ClassifyResponse(
        role=role,
        model=PINNED_MODEL,
        tracing_active=is_tracing_configured(),
    )


@app.post("/api/chat")
async def chat(
    payload: ChatRequest,
    request: Request,
    user: AuthenticatedUser = Depends(verify_session),
) -> StreamingResponse:
    """Authenticated chat endpoint.

    Protected with unified auth dependency and passes user-scoped Supabase client.
    """
    sb_client = get_supabase_client(user)
    request.state.user = user
    request.state.supabase_access_token = user.token
    request.state.supabase_client = sb_client
    return await stream_chat_response(payload, user=user, supabase_client=sb_client)
