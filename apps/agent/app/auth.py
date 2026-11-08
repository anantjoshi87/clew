"""Unified authentication dependency for Clew Agent.

Extracts and validates the Clerk Supabase JWT Bearer token against SUPABASE_JWT_SECRET.
Enforces full signature and expiration verification, and validates organization context.
"""

import base64
import os
from dataclasses import dataclass
from pathlib import Path
from typing import Annotated
from dotenv import load_dotenv
import jwt
from jwt import PyJWKClient
from fastapi import Header, HTTPException

# Load environment configuration
load_dotenv(Path(__file__).resolve().parents[1] / ".env.local", override=True)
load_dotenv(Path(__file__).resolve().parents[2] / "web" / ".env.local", override=True)


@dataclass
class AuthenticatedUser:
    """Represents an authenticated user context with tokens and organization information."""

    token: str
    org_id: str
    user_id: str | None = None
    analysis_id: str | None = None


def _verify_analysis_credential(clean_token: str, supabase_jwt_secret: str) -> dict:
    """Verify signed analysis credential token restricted strictly to HS256."""
    candidates: list[str | bytes] = [supabase_jwt_secret]
    try:
        decoded_bytes = base64.b64decode(supabase_jwt_secret)
        if len(decoded_bytes) in (32, 64):
            candidates.append(decoded_bytes)
    except Exception:
        pass

    last_error: Exception | None = None
    for secret_candidate in candidates:
        try:
            return jwt.decode(
                clean_token,
                secret_candidate,
                algorithms=["HS256"],
                options={"verify_signature": True, "verify_exp": True, "verify_aud": False},
            )
        except jwt.PyJWTError as err:
            last_error = err

    raise HTTPException(
        status_code=401,
        detail=f"Invalid analysis credential: {last_error}",
    )


def _decode_and_verify_token(clean_token: str, supabase_jwt_secret: str) -> dict:
    """Verify JWT using Clerk template configured algorithm (HS256 or RS256 JWKS)."""
    try:
        header = jwt.get_unverified_header(clean_token)
    except Exception as err:
        print(f"[auth] Failed to parse JWT header: {err}")
        raise HTTPException(
            status_code=401,
            detail="Invalid or expired session token",
        ) from err

    alg = header.get("alg", "HS256")
    last_error: Exception | None = None

    if alg == "RS256":
        # Clerk instance JWKS verification
        try:
            unverified = jwt.decode(clean_token, options={"verify_signature": False})
            iss = unverified.get("iss", "").rstrip("/")
            if iss:
                jwks_url = f"{iss}/.well-known/jwks.json"
                jwks_client = PyJWKClient(jwks_url)
                signing_key = jwks_client.get_signing_key_from_jwt(clean_token)
                return jwt.decode(
                    clean_token,
                    signing_key.key,
                    algorithms=["RS256"],
                    options={"verify_signature": True, "verify_exp": True, "verify_aud": False},
                )
        except Exception as err:
            last_error = err
            print(f"[auth] RS256 JWKS verification failed: {err}")

    elif alg == "HS256":
        candidates: list[str | bytes] = [supabase_jwt_secret]
        try:
            decoded_bytes = base64.b64decode(supabase_jwt_secret)
            if len(decoded_bytes) in (32, 64):
                candidates.append(decoded_bytes)
        except Exception:
            pass

        for secret_candidate in candidates:
            try:
                return jwt.decode(
                    clean_token,
                    secret_candidate,
                    algorithms=["HS256"],
                    audience="authenticated",
                    options={"verify_signature": True, "verify_exp": True},
                )
            except (jwt.InvalidAudienceError, jwt.MissingRequiredClaimError):
                try:
                    return jwt.decode(
                        clean_token,
                        secret_candidate,
                        algorithms=["HS256"],
                        options={"verify_signature": True, "verify_exp": True, "verify_aud": False},
                    )
                except jwt.PyJWTError as err:
                    last_error = err
            except jwt.PyJWTError as err:
                last_error = err

    print(f"[auth] JWT verification failed (alg={alg}): {last_error}")
    raise HTTPException(
        status_code=401,
        detail="Invalid or expired session token",
    ) from last_error


def verify_session(
    authorization: Annotated[str | None, Header()] = None,
    x_analysis_credential: Annotated[str | None, Header(alias="X-Analysis-Credential")] = None,
) -> AuthenticatedUser:
    """Verify session token and organization claim.

    Accepts the Clerk Supabase JWT in Authorization, and optional
    X-Analysis-Credential carrying the signed analysis token.
    Extracts analysis_id from either the signed credential or token payload,
    and ensures the Supabase client uses the valid Clerk token for database queries.
    """
    if not isinstance(authorization, str) or not authorization.strip():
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

    payload = _decode_and_verify_token(clean_token, supabase_jwt_secret)

    org_id = payload.get("org_id")
    if not org_id and isinstance(payload.get("o"), dict):
        org_id = payload["o"].get("id")

    if not org_id:
        raise HTTPException(
            status_code=401,
            detail="Unauthorized: Token missing organization claim",
        )

    analysis_id = payload.get("analysis_id")
    supabase_token = payload.get("user_token") or clean_token

    # Check for dedicated signed analysis credential header
    if x_analysis_credential and isinstance(x_analysis_credential, str):
        try:
            cred_payload = _verify_analysis_credential(x_analysis_credential.strip(), supabase_jwt_secret)
            cred_analysis_id = cred_payload.get("analysis_id")
            cred_org_id = cred_payload.get("org_id")
            if not cred_analysis_id or not cred_org_id:
                raise HTTPException(
                    status_code=401,
                    detail="Invalid analysis credential: missing required claims.",
                )
            if str(cred_org_id) != str(org_id):
                raise HTTPException(
                    status_code=403,
                    detail="Organization mismatch between session token and analysis credential.",
                )
            analysis_id = str(cred_analysis_id)
            if cred_payload.get("user_token"):
                supabase_token = str(cred_payload["user_token"])
        except HTTPException:
            raise
        except Exception as err:
            raise HTTPException(
                status_code=401,
                detail=f"Invalid analysis credential: {err}",
            ) from err

    return AuthenticatedUser(
        token=supabase_token,
        org_id=str(org_id),
        user_id=payload.get("sub"),
        analysis_id=str(analysis_id) if analysis_id else None,
    )
