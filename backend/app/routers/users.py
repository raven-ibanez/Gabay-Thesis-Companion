from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status

from app.core.rbac import require_coordinator
from app.core.security import AuthenticatedUser, RoleName, get_current_user
from app.core.supabase_client import get_db_connection, get_supabase_admin
from app.domain.fsm import ProgramType, STATUS_LABELS, TERM_LABELS
from app.schemas.users import AuthMeResponse, UserCreate, UserOut, UserUpdate

router = APIRouter(prefix="/api", tags=["Auth & Users"])


@router.get("/auth/me", response_model=AuthMeResponse)
def get_me(user: AuthenticatedUser = Depends(get_current_user)) -> AuthMeResponse:
    with get_db_connection() as conn:
        with conn.cursor() as cur:
            if user.role == "student":
                cur.execute(
                    """
                    SELECT g.id, g.group_code, g.title, g.program, g.academic_year,
                           g.current_term, g.term_status
                    FROM public.groups g
                    JOIN public.group_members gm ON gm.group_id = g.id
                    WHERE gm.student_id = %s
                    ORDER BY g.created_at DESC
                    """,
                    (user.id,),
                )
            elif user.role == "adviser":
                cur.execute(
                    """
                    SELECT id, group_code, title, program, academic_year,
                           current_term, term_status
                    FROM public.groups
                    WHERE adviser_id = %s
                    ORDER BY created_at DESC
                    """,
                    (user.id,),
                )
            else:
                cur.execute(
                    """
                    SELECT id, group_code, title, program, academic_year,
                           current_term, term_status
                    FROM public.groups
                    ORDER BY created_at DESC
                    LIMIT 50
                    """
                )
            rows = cur.fetchall()

    groups = [
        {
            **r,
            "current_term_label": TERM_LABELS[r["current_term"]],
            "term_status_label": STATUS_LABELS[r["term_status"]],
        }
        for r in rows
    ]

    return AuthMeResponse(
        user=UserOut(
            id=user.id,
            email=user.email,
            full_name=user.full_name,
            role=user.role,
            institutional_id=user.institutional_id,
            program=user.program,
            is_active=user.is_active,
        ),
        groups=groups,
    )


@router.get("/users", response_model=list[UserOut])
def list_users(
    role: RoleName | None = Query(default=None),
    program: ProgramType | None = Query(default=None),
    is_active: bool | None = Query(default=None),
    search: str | None = Query(default=None),
    _: AuthenticatedUser = Depends(require_coordinator),
) -> list[UserOut]:
    conditions: list[str] = ["TRUE"]
    params: list = []

    if role:
        conditions.append("r.name = %s")
        params.append(role)
    if program:
        conditions.append("u.program = %s::public.program_type")
        params.append(program)
    if is_active is not None:
        conditions.append("u.is_active = %s")
        params.append(is_active)
    if search:
        conditions.append(
            "(u.full_name ILIKE %s OR u.email ILIKE %s OR COALESCE(u.institutional_id, '') ILIKE %s)"
        )
        pattern = f"%{search.strip()}%"
        params.extend([pattern, pattern, pattern])

    sql = f"""
        SELECT u.id, u.email, u.full_name, r.name AS role,
               u.institutional_id, u.program, u.is_active, u.created_at
        FROM public.users u
        JOIN public.roles r ON r.id = u.role_id
        WHERE {' AND '.join(conditions)}
        ORDER BY u.created_at DESC
    """

    with get_db_connection() as conn:
        with conn.cursor() as cur:
            cur.execute(sql, params)
            rows = cur.fetchall()

    return [UserOut(**row) for row in rows]


@router.post("/users", response_model=UserOut, status_code=status.HTTP_201_CREATED)
def create_user(
    payload: UserCreate,
    _: AuthenticatedUser = Depends(require_coordinator),
) -> UserOut:
    if payload.role == "student" and not payload.program:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Students must be assigned a program ('BSCS' or 'BSIT').",
        )

    supabase = get_supabase_admin()
    try:
        auth_resp = supabase.auth.admin.create_user(
            {
                "email": payload.email,
                "password": payload.password,
                "email_confirm": True,
                "user_metadata": {"full_name": payload.full_name, "role": payload.role},
            }
        )
        new_user_id = UUID(str(auth_resp.user.id))
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Failed to provision Supabase Auth account: {exc}",
        ) from exc

    with get_db_connection() as conn:
        with conn.transaction():
            with conn.cursor() as cur:
                cur.execute(
                    "SELECT id FROM public.roles WHERE name = %s LIMIT 1",
                    (payload.role,),
                )
                role_row = cur.fetchone()
                if not role_row:
                    raise HTTPException(status_code=400, detail="Invalid role.")

                cur.execute(
                    """
                    INSERT INTO public.users (id, role_id, email, full_name, institutional_id, program)
                    VALUES (%s, %s, %s, %s, %s, %s)
                    RETURNING id, email, full_name, institutional_id, program, is_active, created_at
                    """,
                    (
                        new_user_id,
                        role_row["id"],
                        payload.email,
                        payload.full_name,
                        payload.institutional_id,
                        payload.program,
                    ),
                )
                row = cur.fetchone()

    return UserOut(**row, role=payload.role)


@router.patch("/users/{user_id}", response_model=UserOut)
def update_user(
    user_id: UUID,
    payload: UserUpdate,
    _: AuthenticatedUser = Depends(require_coordinator),
) -> UserOut:
    updates: list[str] = []
    params: list = []

    with get_db_connection() as conn:
        with conn.transaction():
            with conn.cursor() as cur:
                if payload.role is not None:
                    cur.execute(
                        "SELECT id FROM public.roles WHERE name = %s LIMIT 1",
                        (payload.role,),
                    )
                    role_row = cur.fetchone()
                    if not role_row:
                        raise HTTPException(status_code=400, detail="Invalid role.")
                    updates.append("role_id = %s")
                    params.append(role_row["id"])

                if payload.full_name is not None:
                    updates.append("full_name = %s")
                    params.append(payload.full_name)
                if payload.institutional_id is not None:
                    updates.append("institutional_id = %s")
                    params.append(payload.institutional_id)
                if payload.program is not None:
                    updates.append("program = %s::public.program_type")
                    params.append(payload.program)
                if payload.is_active is not None:
                    updates.append("is_active = %s")
                    params.append(payload.is_active)

                if not updates:
                    raise HTTPException(status_code=400, detail="No fields supplied for update.")

                params.append(user_id)
                cur.execute(
                    f"""
                    UPDATE public.users
                    SET {', '.join(updates)}
                    WHERE id = %s
                    RETURNING id
                    """,
                    params,
                )
                if not cur.fetchone():
                    raise HTTPException(status_code=404, detail="User not found.")

                cur.execute(
                    """
                    SELECT u.id, u.email, u.full_name, r.name AS role,
                           u.institutional_id, u.program, u.is_active, u.created_at
                    FROM public.users u
                    JOIN public.roles r ON r.id = u.role_id
                    WHERE u.id = %s
                    """,
                    (user_id,),
                )
                row = cur.fetchone()

    return UserOut(**row)
