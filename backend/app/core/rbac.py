from typing import Callable
from uuid import UUID

from fastapi import Depends, HTTPException, status

from app.core.security import AuthenticatedUser, RoleName, get_current_user
from app.core.supabase_client import get_db_connection


def require_roles(*allowed_roles: RoleName) -> Callable[[AuthenticatedUser], AuthenticatedUser]:
    def _checker(user: AuthenticatedUser = Depends(get_current_user)) -> AuthenticatedUser:
        if user.role not in allowed_roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Action requires one of roles: {', '.join(allowed_roles)}.",
            )
        return user

    return _checker


require_coordinator = require_roles("coordinator")
require_adviser = require_roles("adviser")
require_student = require_roles("student")
require_adviser_or_coordinator = require_roles("adviser", "coordinator")


def fetch_group_or_404(conn, group_id: UUID) -> dict:
    with conn.cursor() as cur:
        cur.execute(
            """
            SELECT g.*,
                   adv.full_name AS adviser_name,
                   adv.email AS adviser_email
            FROM public.groups g
            LEFT JOIN public.users adv ON adv.id = g.adviser_id
            WHERE g.id = %s
            LIMIT 1
            """,
            (group_id,),
        )
        group = cur.fetchone()
    if not group:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Group not found.",
        )
    return group


def is_group_member(conn, group_id: UUID, user_id: UUID) -> bool:
    with conn.cursor() as cur:
        cur.execute(
            """
            SELECT 1 FROM public.group_members
            WHERE group_id = %s AND student_id = %s
            LIMIT 1
            """,
            (group_id, user_id),
        )
        return cur.fetchone() is not None


def assert_group_access(
    conn,
    group_id: UUID,
    user: AuthenticatedUser,
    *,
    allow_archived_read: bool = False,
) -> dict:
    group = fetch_group_or_404(conn, group_id)

    if user.role == "coordinator":
        return group

    if user.role == "adviser" and group["adviser_id"] == user.id:
        return group

    if user.role == "student" and is_group_member(conn, group_id, user.id):
        return group

    if allow_archived_read and group["term_status"] == "archived":
        return group

    raise HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail="You do not have access to this group.",
    )


def assert_assigned_adviser_or_coordinator(
    conn,
    group_id: UUID,
    user: AuthenticatedUser,
    *,
    coordinator_allowed: bool = True,
) -> dict:
    group = fetch_group_or_404(conn, group_id)

    if coordinator_allowed and user.role == "coordinator":
        return group

    if user.role == "adviser" and group["adviser_id"] == user.id:
        return group

    raise HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail="Only the assigned adviser"
        + (" or coordinator" if coordinator_allowed else "")
        + " may perform this action.",
    )


def assert_group_student_or_coordinator(
    conn,
    group_id: UUID,
    user: AuthenticatedUser,
) -> dict:
    group = fetch_group_or_404(conn, group_id)

    if user.role == "coordinator":
        return group

    if user.role == "student" and is_group_member(conn, group_id, user.id):
        return group

    raise HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail="Only members of this group or a coordinator may perform this upload.",
    )


def get_group_member_user_ids(conn, group_id: UUID) -> set[UUID]:
    with conn.cursor() as cur:
        cur.execute(
            "SELECT student_id FROM public.group_members WHERE group_id = %s",
            (group_id,),
        )
        return {row["student_id"] for row in cur.fetchall()}


def ensure_group_not_archived(group: dict) -> None:
    if group["term_status"] == "archived":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This project is archived and read-only.",
        )
