from dataclasses import dataclass
from typing import Literal
from uuid import UUID

import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from app.core.config import get_settings
from app.core.supabase_client import get_db_connection, get_supabase_admin

RoleName = Literal["student", "adviser", "coordinator"]

bearer_scheme = HTTPBearer(auto_error=False)


@dataclass(frozen=True)
class AuthenticatedUser:
    id: UUID
    email: str
    full_name: str
    role: RoleName
    program: str | None
    institutional_id: str | None
    is_active: bool


def _decode_supabase_user_id(token: str) -> UUID:
    settings = get_settings()

    if settings.supabase_jwt_secret:
        try:
            payload = jwt.decode(
                token,
                settings.supabase_jwt_secret,
                algorithms=["HS256"],
                options={"verify_aud": False},
            )
            sub = payload.get("sub")
            if sub:
                return UUID(str(sub))
        except jwt.PyJWTError:
            # Fall back to Supabase Auth verification (supports asymmetric JWKS tokens)
            pass

    try:
        supabase = get_supabase_admin()
        user_response = supabase.auth.get_user(token)
        if user_response and user_response.user and user_response.user.id:
            return UUID(str(user_response.user.id))
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired authentication token.",
        ) from exc

    raise HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Unable to verify authentication token.",
    )


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
) -> AuthenticatedUser:
    if credentials is None or not credentials.credentials:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing Authorization Bearer token.",
        )

    user_id = _decode_supabase_user_id(credentials.credentials)

    with get_db_connection() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT u.id, u.email, u.full_name, u.program, u.institutional_id,
                       u.is_active, r.name AS role
                FROM public.users u
                JOIN public.roles r ON r.id = u.role_id
                WHERE u.id = %s
                LIMIT 1
                """,
                (user_id,),
            )
            row = cur.fetchone()

    if not row:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="User profile is not provisioned in Gabay.",
        )

    if not row["is_active"]:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="User account is inactive. Contact your program coordinator.",
        )

    return AuthenticatedUser(
        id=row["id"],
        email=row["email"],
        full_name=row["full_name"],
        role=row["role"],
        program=row["program"],
        institutional_id=row["institutional_id"],
        is_active=row["is_active"],
    )
