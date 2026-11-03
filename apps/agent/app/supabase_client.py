import os

from supabase import Client, ClientOptions, create_client


def get_supabase_client(access_token: str) -> Client:
    supabase_url = os.getenv("SUPABASE_URL")
    supabase_anon_key = os.getenv("SUPABASE_ANON_KEY")
    if not supabase_url or not supabase_anon_key:
        raise RuntimeError("SUPABASE_URL and SUPABASE_ANON_KEY must be configured.")

    options = ClientOptions(
        headers={"Authorization": f"Bearer {access_token}"} if access_token else {}
    )
    return create_client(supabase_url, supabase_anon_key, options)
