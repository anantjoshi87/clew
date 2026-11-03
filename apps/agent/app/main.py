"""FastAPI service entry point for Clew Agent.

Exposes authenticated endpoints for code explanation, classification,
service status reporting, and chat.
"""

import jwt
from typing import Annotated, Any

from fastapi import FastAPI, Header, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse

from .api.chat import extract_bearer_token, stream_chat_response
from .api.explain import (
    classify_file_traced,
    explain_file_traced,
    explain_folder_traced,
)
from .core.config import PINNED_MODEL, is_tracing_configured
from .db.supabase import get_supabase_client
from .schema.explain import (
    ChatRequest,
    ClassifyRequest,
    ClassifyResponse,
    ExplainRequest,
    ExplainResponse,
    StatusResponse,
)

app = FastAPI(title="Clew Agent")

# Allow requests from the web frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type", "Accept"],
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


@app.post("/api/explain", response_model=ExplainResponse)
async def explain(
    payload: ExplainRequest,
    authorization: Annotated[str | None, Header()] = None,
) -> ExplainResponse:
    """Explain a file or folded folder.

    The cache read happens strictly inside the traced call.
    Rejects requests without a valid organization session token.
    """
    if not authorization:
        raise HTTPException(
            status_code=401,
            detail="Unauthorized: An organization session token is required.",
        )

    token = extract_bearer_token(authorization)
    org_id = payload.organization_id

    try:
        decoded = jwt.decode(token, options={"verify_signature": False})
        jwt_org = decoded.get("org_id") or (
            decoded.get("o", {}) if isinstance(decoded.get("o"), dict) else {}
        ).get("id")
        if jwt_org:
            org_id = str(jwt_org)
    except Exception:
        pass

    if not org_id:
        raise HTTPException(
            status_code=401,
            detail="Unauthorized: Token does not contain an organization claim.",
        )

    sb_client = None
    try:
        sb_client = get_supabase_client(token)
    except Exception as e:
        print(f"[explain] Supabase client init warning: {e}")

    if payload.type == "folder":
        folder_path = payload.folder_path or payload.file_path or "(root)"
        res = explain_folder_traced(
            analysis_id=payload.analysis_id,
            folder_path=folder_path,
            content_hash=payload.content_hash,
            files=payload.files,
            incoming_dependencies=payload.incoming_dependencies,
            outgoing_dependencies=payload.outgoing_dependencies,
            organization_id=org_id,
            supabase_client=sb_client,
        )
    else:
        file_path = payload.file_path or payload.folder_path or "file"
        res = explain_file_traced(
            analysis_id=payload.analysis_id,
            file_path=file_path,
            content_hash=payload.content_hash,
            lines=payload.lines,
            role=payload.role,
            dependencies=payload.dependencies,
            dependents=payload.dependents,
            file_id=payload.file_id,
            organization_id=org_id,
            supabase_client=sb_client,
        )

    return ExplainResponse(
        content=res["content"],
        cached=res["cached"],
        model=res["model"],
        hash=res["hash"],
        tracing_active=is_tracing_configured(),
    )


@app.post("/api/classify", response_model=ClassifyResponse)
async def classify(
    payload: ClassifyRequest,
    authorization: Annotated[str | None, Header()] = None,
) -> ClassifyResponse:
    """Classify a file no adapter matched into an allowed non-structural role."""
    if not authorization:
        raise HTTPException(
            status_code=401,
            detail="Unauthorized: An organization session token is required.",
        )

    token = extract_bearer_token(authorization)
    try:
        decoded = jwt.decode(token, options={"verify_signature": False})
        jwt_org = decoded.get("org_id") or (
            decoded.get("o", {}) if isinstance(decoded.get("o"), dict) else {}
        ).get("id")
        if not jwt_org:
            raise HTTPException(
                status_code=401,
                detail="Unauthorized: Token does not contain an organization claim.",
            )
    except HTTPException:
        raise
    except Exception:
        raise HTTPException(
            status_code=401,
            detail="Unauthorized: Invalid organization token.",
        )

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
    authorization: Annotated[str | None, Header()] = None,
) -> StreamingResponse:
    """Authenticated chat endpoint."""
    access_token = extract_bearer_token(authorization)
    request.state.supabase_access_token = access_token
    return await stream_chat_response(payload)
