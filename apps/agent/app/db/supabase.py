"""Supabase client helper for authenticated requests with RLS enforcement."""

import os
from pathlib import Path
from dotenv import load_dotenv
from supabase import Client, ClientOptions, create_client

load_dotenv(Path(__file__).resolve().parents[2] / ".env.local")
load_dotenv(Path(__file__).resolve().parents[3] / "web" / ".env.local")


def get_supabase_client(access_token: str | None = None) -> Client:
    """Construct Supabase client scoped to caller JWT if provided."""
    supabase_url = os.getenv("NEXT_PUBLIC_SUPABASE_URL") or os.getenv("SUPABASE_URL")
    supabase_key = (
        os.getenv("SUPABASE_SECRET_KEY")
        or os.getenv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY")
        or os.getenv("SUPABASE_ANON_KEY")
    )

    if not supabase_url or not supabase_key:
        raise RuntimeError("SUPABASE_URL and key must be configured in environment.")

    headers: dict[str, str] = {}
    if access_token:
        headers["Authorization"] = f"Bearer {access_token}"

    options = ClientOptions(headers=headers)
    return create_client(supabase_url, supabase_key, options)
