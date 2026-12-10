from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status

from app.core.rbac import assert_group_access, require_coordinator
from app.core.security import AuthenticatedUser, get_current_user
from app.core.supabase_client import get_db_connection
from app.domain.fsm import (
    CurriculumTerm,
    ProgramType,
    STATUS_LABELS,
    TERM_LABELS,
    TermStatus,
    get_initial_term,
)
from app.schemas.groups import (
    GroupAdviserAssign,
    GroupCreate,
    GroupMemberAdd,
    GroupMemberOut,
    GroupOut,
    GroupUpdate,
)

router = APIRouter(prefix="/api/groups", tags=["Groups"])


def _hydrate_group(conn, group_row: dict) -> GroupOut:
    with conn.cursor() as cur:
        cur.execute(
            """
            SELECT gm.id, gm.student_id, u.full_name, u.email,
                   u.institutional_id, gm.is_leader, gm.joined_at
            FROM public.group_members gm
            JOIN public.users u ON u.id = gm.student_id
            WHERE gm.group_id = %s
            ORDER BY gm.is_leader DESC, u.full_name ASC
            """,
            (group_row["id"],),
        )
        members = [GroupMemberOut(**m) for m in cur.fetchall()]

    return GroupOut(
        **group_row,
        current_term_label=TERM_LABELS[group_row["current_term"]],
        term_status_label=STATUS_LABELS[group_row["term_status"]],
        members=members,
    )


@router.get("", response_model=list[GroupOut])
def list_groups(
    program: ProgramType | None = Query(default=None),
    current_term: CurriculumTerm | None = Query(default=None),
    term_status: TermStatus | None = Query(default=None),
    academic_year: str | None = Query(default=None),
    archived_only: bool = Query(default=False),
    user: AuthenticatedUser = Depends(get_current_user),
) -> list[GroupOut]:
    conditions: list[str] = ["TRUE"]
    params: list = []

    if archived_only:
        conditions.append("g.term_status = 'archived'")
    else:
        if user.role == "student":
            conditions.append(
                "EXISTS (SELECT 1 FROM public.group_members gm WHERE gm.group_id = g.id AND gm.student_id = %s)"
            )
            params.append(user.id)
        elif user.role == "adviser":
            conditions.append("g.adviser_id = %s")
            params.append(user.id)

    if program:
        conditions.append("g.program = %s::public.program_type")
        params.append(program)
    if current_term:
        conditions.append("g.current_term = %s::public.curriculum_term")
        params.append(current_term)
    if term_status:
        conditions.append("g.term_status = %s::public.term_status_type")
        params.append(term_status)
    if academic_year:
        conditions.append("g.academic_year = %s")
        params.append(academic_year)

    sql = f"""
        SELECT g.*,
               adv.full_name AS adviser_name,
               adv.email AS adviser_email
        FROM public.groups g
        LEFT JOIN public.users adv ON adv.id = g.adviser_id
        WHERE {' AND '.join(conditions)}
        ORDER BY g.updated_at DESC
    """

    with get_db_connection() as conn:
        with conn.cursor() as cur:
            cur.execute(sql, params)
            rows = cur.fetchall()
        return [_hydrate_group(conn, r) for r in rows]


@router.post("", response_model=GroupOut, status_code=status.HTTP_201_CREATED)
def create_group(
    payload: GroupCreate,
    coordinator: AuthenticatedUser = Depends(require_coordinator),
) -> GroupOut:
    initial_term = get_initial_term(payload.program)

    with get_db_connection() as conn:
        with conn.transaction():
            with conn.cursor() as cur:
                if payload.adviser_id:
                    cur.execute(
                        """
                        SELECT r.name AS role
                        FROM public.users u
                        JOIN public.roles r ON r.id = u.role_id
                        WHERE u.id = %s
                        """,
                        (payload.adviser_id,),
                    )
                    adv = cur.fetchone()
                    if not adv or adv["role"] != "adviser":
                        raise HTTPException(
                            status_code=400,
                            detail="Assigned adviser_id must belong to a user with the 'adviser' role.",
                        )

                cur.execute(
                    """
                    INSERT INTO public.groups (
                        group_code, title, abstract, program, academic_year,
                        current_term, term_status, adviser_id, coordinator_id
                    )
                    VALUES (%s, %s, %s, %s::public.program_type, %s, %s::public.curriculum_term, 'in_progress', %s, %s)
                    RETURNING id
                    """,
                    (
                        payload.group_code.strip(),
                        payload.title.strip(),
                        payload.abstract,
                        payload.program,
                        payload.academic_year.strip(),
                        initial_term,
                        payload.adviser_id,
                        coordinator.id,
                    ),
                )
                group_id = cur.fetchone()["id"]

                for student_id in payload.student_ids:
                    cur.execute(
                        """
                        INSERT INTO public.group_members (group_id, student_id, is_leader)
                        VALUES (%s, %s, %s)
                        ON CONFLICT (group_id, student_id) DO NOTHING
                        """,
                        (group_id, student_id, student_id == payload.leader_student_id),
                    )

                cur.execute(
                    """
                    SELECT g.*, adv.full_name AS adviser_name, adv.email AS adviser_email
                    FROM public.groups g
                    LEFT JOIN public.users adv ON adv.id = g.adviser_id
                    WHERE g.id = %s
                    """,
                    (group_id,),
                )
                group_row = cur.fetchone()

        return _hydrate_group(conn, group_row)


@router.get("/{group_id}", response_model=GroupOut)
def get_group(
    group_id: UUID,
    user: AuthenticatedUser = Depends(get_current_user),
) -> GroupOut:
    with get_db_connection() as conn:
        group = assert_group_access(conn, group_id, user, allow_archived_read=True)
        return _hydrate_group(conn, group)


@router.patch("/{group_id}", response_model=GroupOut)
def update_group(
    group_id: UUID,
    payload: GroupUpdate,
    user: AuthenticatedUser = Depends(get_current_user),
) -> GroupOut:
    with get_db_connection() as conn:
        group = assert_group_access(conn, group_id, user)
        if group["term_status"] == "archived":
            raise HTTPException(status_code=409, detail="Archived groups cannot be modified.")

        if user.role != "coordinator" and (
            payload.academic_year is not None or payload.adviser_id is not None
        ):
            raise HTTPException(
                status_code=403,
                detail="Only coordinators can update academic_year or adviser_id.",
            )

        updates: list[str] = []
        params: list = []
        if payload.title is not None:
            updates.append("title = %s")
            params.append(payload.title.strip())
        if payload.abstract is not None:
            updates.append("abstract = %s")
            params.append(payload.abstract)
        if payload.academic_year is not None:
            updates.append("academic_year = %s")
            params.append(payload.academic_year.strip())
        if payload.adviser_id is not None:
            updates.append("adviser_id = %s")
            params.append(payload.adviser_id)

        if not updates:
            raise HTTPException(status_code=400, detail="No fields supplied for update.")

        params.append(group_id)
        with conn.transaction():
            with conn.cursor() as cur:
                cur.execute(
                    f"UPDATE public.groups SET {', '.join(updates)} WHERE id = %s",
                    params,
                )
                cur.execute(
                    """
                    SELECT g.*, adv.full_name AS adviser_name, adv.email AS adviser_email
                    FROM public.groups g
                    LEFT JOIN public.users adv ON adv.id = g.adviser_id
                    WHERE g.id = %s
                    """,
                    (group_id,),
                )
                updated = cur.fetchone()

        return _hydrate_group(conn, updated)


@router.post("/{group_id}/members", response_model=GroupOut)
def add_group_member(
    group_id: UUID,
    payload: GroupMemberAdd,
    _: AuthenticatedUser = Depends(require_coordinator),
) -> GroupOut:
    with get_db_connection() as conn:
        with conn.transaction():
            with conn.cursor() as cur:
                cur.execute("SELECT program, term_status FROM public.groups WHERE id = %s", (group_id,))
                group = cur.fetchone()
                if not group:
                    raise HTTPException(status_code=404, detail="Group not found.")
                if group["term_status"] == "archived":
                    raise HTTPException(status_code=409, detail="Cannot edit members of an archived group.")

                cur.execute(
                    """
                    SELECT u.program, r.name AS role
                    FROM public.users u
                    JOIN public.roles r ON r.id = u.role_id
                    WHERE u.id = %s
                    """,
                    (payload.student_id,),
                )
                student = cur.fetchone()
                if not student or student["role"] != "student":
                    raise HTTPException(status_code=400, detail="Target user must be a student.")
                if student["program"] and student["program"] != group["program"]:
                    raise HTTPException(
                        status_code=400,
                        detail=f"Student program ({student['program']}) does not match group program ({group['program']}).",
                    )

                if payload.is_leader:
                    cur.execute(
                        "UPDATE public.group_members SET is_leader = FALSE WHERE group_id = %s",
                        (group_id,),
                    )

                cur.execute(
                    """
                    INSERT INTO public.group_members (group_id, student_id, is_leader)
                    VALUES (%s, %s, %s)
                    ON CONFLICT (group_id, student_id)
                    DO UPDATE SET is_leader = EXCLUDED.is_leader
                    """,
                    (group_id, payload.student_id, payload.is_leader),
                )

                cur.execute(
                    """
                    SELECT g.*, adv.full_name AS adviser_name, adv.email AS adviser_email
                    FROM public.groups g
                    LEFT JOIN public.users adv ON adv.id = g.adviser_id
                    WHERE g.id = %s
                    """,
                    (group_id,),
                )
                updated = cur.fetchone()

        return _hydrate_group(conn, updated)


@router.delete("/{group_id}/members/{student_id}", status_code=status.HTTP_204_NO_CONTENT)
def remove_group_member(
    group_id: UUID,
    student_id: UUID,
    _: AuthenticatedUser = Depends(require_coordinator),
) -> None:
    with get_db_connection() as conn:
        with conn.transaction():
            with conn.cursor() as cur:
                cur.execute(
                    "DELETE FROM public.group_members WHERE group_id = %s AND student_id = %s",
                    (group_id, student_id),
                )


@router.patch("/{group_id}/adviser", response_model=GroupOut)
def assign_group_adviser(
    group_id: UUID,
    payload: GroupAdviserAssign,
    _: AuthenticatedUser = Depends(require_coordinator),
) -> GroupOut:
    with get_db_connection() as conn:
        with conn.transaction():
            with conn.cursor() as cur:
                if payload.adviser_id is not None:
                    cur.execute(
                        """
                        SELECT r.name AS role
                        FROM public.users u
                        JOIN public.roles r ON r.id = u.role_id
                        WHERE u.id = %s
                        """,
                        (payload.adviser_id,),
                    )
                    adv = cur.fetchone()
                    if not adv or adv["role"] != "adviser":
                        raise HTTPException(
                            status_code=400,
                            detail="Target user must hold the 'adviser' role.",
                        )

                cur.execute(
                    "UPDATE public.groups SET adviser_id = %s WHERE id = %s RETURNING id",
                    (payload.adviser_id, group_id),
                )
                if not cur.fetchone():
                    raise HTTPException(status_code=404, detail="Group not found.")

                cur.execute(
                    """
                    SELECT g.*, adv.full_name AS adviser_name, adv.email AS adviser_email
                    FROM public.groups g
                    LEFT JOIN public.users adv ON adv.id = g.adviser_id
                    WHERE g.id = %s
                    """,
                    (group_id,),
                )
                updated = cur.fetchone()

        return _hydrate_group(conn, updated)
