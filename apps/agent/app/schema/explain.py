"""Pydantic schemas for explain, classify, and service status endpoints."""

from typing import Any
from pydantic import BaseModel, Field


class ExplainRequest(BaseModel):
    """Request payload for file or folder structural explanation."""

    analysis_id: str = Field(min_length=1)
    repo_name: str | None = None
    type: str = Field(default="file", pattern="^(file|folder)$")
    file_path: str | None = None
    folder_path: str | None = None
    content_hash: str = Field(min_length=1)
    lines: int = 0
    role: str | None = None
    dependencies: list[str] = Field(default_factory=list)
    dependents: list[str] = Field(default_factory=list)
    files: list[dict[str, Any]] = Field(default_factory=list)
    incoming_dependencies: list[str] = Field(default_factory=list)
    outgoing_dependencies: list[str] = Field(default_factory=list)
    file_id: str | None = None
    bypass_cache: bool = False


class ExplainResponse(BaseModel):
    """Response payload for generated or cached explanation."""

    content: str
    cached: bool
    model: str
    hash: str
    tracing_active: bool


class ClassifyRequest(BaseModel):
    """Request payload for file role classification."""

    file_path: str = Field(min_length=1)
    lines: int = 0
    imports: list[str] = Field(default_factory=list)
    imported_by: list[str] = Field(default_factory=list)


class ClassifyResponse(BaseModel):
    """Response payload for file role classification."""

    role: str
    model: str
    tracing_active: bool


class StatusResponse(BaseModel):
    """Response payload for agent service health and tracing status."""

    status: str
    model: str
    tracing_active: bool


class ChatRequest(BaseModel):
    """Request payload for interactive repository query agent."""

    analysis_id: str | None = None
    message: str = Field(min_length=1)

