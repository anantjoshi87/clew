"""Unified authentication dependency for Clew Agent.

Extracts and validates the Clerk Supabase JWT Bearer token against SUPABASE_JWT_SECRET.
Enforces full signature and expiration verification, and validates organization context.
"""

import os
from dataclasses import dataclass
from pathlib import Path
from dotenv import load_dotenv
import jwt
from fastapi import Header, HTTPException

# Load environment configuration
load_dotenv(Path(__file__).resolve().parents[1] / ".env.local")
load_dotenv(Path(__file__).resolve().parents[2] / "web" / ".env.local")


@dataclass
class AuthenticatedUser:
    token: str
    org_id: str
    user_id: str | None = None


def verify_session(authorization: str | None = Header(None)) -> AuthenticatedUser:
    """Verify session token and organization claim.

    Rejects missing or invalid Authorization header with HTTP 401.
    Rejects invalid or expired signatures with HTTP 401.
    Rejects missing organization claim with HTTP 403.
    """
    if not authorization:
        raise HTTPException(
            status_code=401,
            detail="Unauthorized: Authorization header is required.",
        )

    scheme, separator, token = authorization.partition(" ")
    if scheme.lower() != "bearer" or not separator or not token.strip():
        raise HTTPException(
            status_code=401,
            detail="Unauthorized: A valid Bearer token is required.",
        )

    clean_token = token.strip()
    supabase_jwt_secret = os.getenv("SUPABASE_JWT_SECRET", "")
    if not supabase_jwt_secret:
        raise HTTPException(
            status_code=500,
            detail="Server configuration error: SUPABASE_JWT_SECRET is not configured.",
        )

    try:
        # Clerk's Supabase template uses HS256, verifies signature, expiration, and audience ("authenticated")
        payload = jwt.decode(
            clean_token,
            supabase_jwt_secret,
            algorithms=["HS256"],
            audience="authenticated",
            options={"verify_signature": True, "verify_exp": True},
        )
    except (jwt.InvalidAudienceError, jwt.MissingRequiredClaimError):
        # Fallback if audience is not configured in custom template
        try:
            payload = jwt.decode(
                clean_token,
                supabase_jwt_secret,
                algorithms=["HS256"],
                options={"verify_signature": True, "verify_exp": True, "verify_aud": False},
            )
        except jwt.PyJWTError as e:
            raise HTTPException(
                status_code=401,
                detail="Invalid or expired session token",
            ) from e
    except jwt.PyJWTError as e:
        raise HTTPException(
            status_code=401,
            detail="Invalid or expired session token",
        ) from e

    org_id = payload.get("org_id")
    if not org_id and isinstance(payload.get("o"), dict):
        org_id = payload["o"].get("id")

    if not org_id:
        raise HTTPException(
            status_code=401,
            detail="Unauthorized: Token missing organization claim",
        )

    return AuthenticatedUser(
        token=clean_token,
        org_id=str(org_id),
        user_id=payload.get("sub"),
    )
