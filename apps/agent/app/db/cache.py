"""Deterministic caching layer for explanations.

Cache keys are prefixed with the pinned model name to ensure that
re-pinning a model invalidates only its own cache.
"""

from supabase import Client

# In-memory explanation cache
_MEMORY_CACHE: dict[str, str] = {}


def make_cache_key(
    organization_id: str,
    model: str,
    target_type: str,
    target: str,
    content_hash: str,
) -> str:
    """Build a deterministic cache key scoped strictly to the organization and pinned model."""
    return f"{organization_id}:{model}:{target_type}:{target}:{content_hash}"


def make_folder_persistent_key(
    analysis_id: str,
    target_type: str,
    target_path: str,
    content_hash: str,
) -> str:
    """Deterministic persistent key identifying analysis, target type, target path, and content hash."""
    if content_hash.startswith(f"{analysis_id}:"):
        return content_hash
    return f"{analysis_id}:{target_type}:{target_path}:{content_hash}"


def get_cached_explanation(
    organization_id: str,
    model: str,
    target_type: str,
    target: str,
    content_hash: str,
    file_id: str | None = None,
    analysis_id: str | None = None,
    supabase_client: Client | None = None,
) -> str | None:
    """Read cached explanation from memory or Supabase.

    Must be executed INSIDE the traced function call so that a cache hit
    appears in LangSmith traces as a recorded run with zero tokens.
    """
    key = make_cache_key(organization_id, model, target_type, target, content_hash)

    # 1. Fast in-memory check
    if key in _MEMORY_CACHE:
        return _MEMORY_CACHE[key]

    # 2. Check Supabase explanations table
    if supabase_client:
        if file_id:
            try:
                res = (
                    supabase_client.table("explanations")
                    .select("content")
                    .eq("file_id", file_id)
                    .eq("hash", content_hash)
                    .eq("model", model)
                    .order("created_at", desc=True)
                    .limit(1)
                    .execute()
                )
                if res.data and len(res.data) > 0:
                    content = str(res.data[0]["content"])
                    _MEMORY_CACHE[key] = content
                    return content
            except Exception as e:
                print(f"[cache] Supabase file lookup error: {e}")
        elif target_type == "folder" and analysis_id:
            persistent_key = make_folder_persistent_key(
                analysis_id=analysis_id,
                target_type=target_type,
                target_path=target,
                content_hash=content_hash,
            )
            try:
                res = (
                    supabase_client.table("explanations")
                    .select("content")
                    .eq("analysis_id", analysis_id)
                    .eq("hash", persistent_key)
                    .eq("model", model)
                    .order("created_at", desc=True)
                    .limit(1)
                    .execute()
                )
                if res.data and len(res.data) > 0:
                    content = str(res.data[0]["content"])
                    _MEMORY_CACHE[key] = content
                    return content
            except Exception as e:
                print(f"[cache] Supabase folder lookup error: {e}")

    return None


def set_cached_explanation(
    organization_id: str,
    model: str,
    target_type: str,
    target: str,
    content_hash: str,
    content: str,
    analysis_id: str | None = None,
    file_id: str | None = None,
    supabase_client: Client | None = None,
) -> None:
    """Store explanation in memory and persist to Supabase if metadata is present."""
    key = make_cache_key(organization_id, model, target_type, target, content_hash)
    _MEMORY_CACHE[key] = content

    if supabase_client and analysis_id and organization_id:
        if file_id:
            try:
                supabase_client.table("explanations").insert(
                    {
                        "analysis_id": analysis_id,
                        "organization_id": organization_id,
                        "file_id": file_id,
                        "content": content,
                        "model": model,
                        "hash": content_hash,
                    }
                ).execute()
            except Exception as e:
                print(f"[cache] Supabase file insert error: {e}")
        elif target_type == "folder":
            persistent_key = make_folder_persistent_key(
                analysis_id=analysis_id,
                target_type=target_type,
                target_path=target,
                content_hash=content_hash,
            )
            try:
                supabase_client.table("explanations").insert(
                    {
                        "analysis_id": analysis_id,
                        "organization_id": organization_id,
                        "file_id": None,
                        "content": content,
                        "model": model,
                        "hash": persistent_key,
                    }
                ).execute()
            except Exception as e:
                print(f"[cache] Supabase folder insert error: {e}")
