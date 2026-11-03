"""Supabase client construction scoped to AuthenticatedUser.

Instantiates a Supabase client per-request using the validated Bearer token
with the public Anon Key, never the service role key.
"""

import os
from pathlib import Path
from dotenv import load_dotenv
from supabase import Client, ClientOptions, create_client
from .auth import AuthenticatedUser

# Load environment configuration
load_dotenv(Path(__file__).resolve().parents[1] / ".env.local")
load_dotenv(Path(__file__).resolve().parents[2] / "web" / ".env.local")


def get_supabase_client(user: AuthenticatedUser) -> Client:
    """Instantiate a Supabase client scoped to AuthenticatedUser using public anon key."""
    supabase_url = os.getenv("NEXT_PUBLIC_SUPABASE_URL") or os.getenv("SUPABASE_URL")
    anon_key = (
        os.getenv("SUPABASE_ANON_KEY")
        or os.getenv("NEXT_PUBLIC_SUPABASE_ANON_KEY")
        or os.getenv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY")
    )

    if not supabase_url or not anon_key:
        raise RuntimeError("SUPABASE_URL and SUPABASE_ANON_KEY must be configured in environment.")

    options = ClientOptions(headers={"Authorization": f"Bearer {user.token}"})
    return create_client(supabase_url, anon_key, options)
