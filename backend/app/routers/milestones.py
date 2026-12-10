from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status

from app.core.rbac import assert_group_access, ensure_group_not_archived
from app.core.security import AuthenticatedUser, get_current_user
from app.core.supabase_client import get_db_connection
from app.domain.fsm import CurriculumTerm
from app.schemas.milestones import MilestoneCreate, MilestoneOut, MilestoneUpdate

router = APIRouter(prefix="/api/groups/{group_id}/milestones", tags=["Gantt Milestones"])


@router.get("", response_model=list[MilestoneOut])
def list_milestones(
    group_id: UUID,
    term: CurriculumTerm | None = Query(default=None),
    user: AuthenticatedUser = Depends(get_current_user),
) -> list[MilestoneOut]:
    with get_db_connection() as conn:
        assert_group_access(conn, group_id, user, allow_archived_read=True)
        with conn.cursor() as cur:
            if term:
                cur.execute(
                    """
                    SELECT * FROM public.gantt_milestones
                    WHERE group_id = %s AND term = %s::public.curriculum_term
                    ORDER BY sort_order ASC, start_date ASC
                    """,
                    (group_id, term),
                )
            else:
                cur.execute(
                    """
                    SELECT * FROM public.gantt_milestones
                    WHERE group_id = %s
                    ORDER BY sort_order ASC, start_date ASC
                    """,
                    (group_id,),
                )
            rows = cur.fetchall()
    return [MilestoneOut(**r) for r in rows]


@router.post("", response_model=MilestoneOut, status_code=status.HTTP_201_CREATED)
def create_milestone(
    group_id: UUID,
    payload: MilestoneCreate,
    user: AuthenticatedUser = Depends(get_current_user),
) -> MilestoneOut:
    with get_db_connection() as conn:
        group = assert_group_access(conn, group_id, user)
        ensure_group_not_archived(group)
        target_term = payload.term or group["current_term"]

        with conn.transaction():
            with conn.cursor() as cur:
                cur.execute(
                    """
                    INSERT INTO public.gantt_milestones (
                        group_id, term, title, description, start_date, end_date,
                        status, progress_percent, sort_order, created_by
                    )
                    VALUES (%s, %s::public.curriculum_term, %s, %s, %s, %s, %s::public.milestone_status, %s, %s, %s)
                    RETURNING *
                    """,
                    (
                        group_id,
                        target_term,
                        payload.title.strip(),
                        payload.description,
                        payload.start_date,
                        payload.end_date,
                        payload.status,
                        payload.progress_percent,
                        payload.sort_order,
                        user.id,
                    ),
                )
                row = cur.fetchone()

    return MilestoneOut(**row)


@router.patch("/{milestone_id}", response_model=MilestoneOut)
def update_milestone(
    group_id: UUID,
    milestone_id: UUID,
    payload: MilestoneUpdate,
    user: AuthenticatedUser = Depends(get_current_user),
) -> MilestoneOut:
    with get_db_connection() as conn:
        group = assert_group_access(conn, group_id, user)
        ensure_group_not_archived(group)

        updates: list[str] = []
        params: list = []
        if payload.title is not None:
            updates.append("title = %s")
            params.append(payload.title.strip())
        if payload.description is not None:
            updates.append("description = %s")
            params.append(payload.description)
        if payload.start_date is not None:
            updates.append("start_date = %s")
            params.append(payload.start_date)
        if payload.end_date is not None:
            updates.append("end_date = %s")
            params.append(payload.end_date)
        if payload.status is not None:
            updates.append("status = %s::public.milestone_status")
            params.append(payload.status)
        if payload.progress_percent is not None:
            updates.append("progress_percent = %s")
            params.append(payload.progress_percent)
        if payload.sort_order is not None:
            updates.append("sort_order = %s")
            params.append(payload.sort_order)

        if not updates:
            raise HTTPException(status_code=400, detail="No fields supplied for update.")

        params.extend([milestone_id, group_id])
        with conn.transaction():
            with conn.cursor() as cur:
                cur.execute(
                    f"""
                    UPDATE public.gantt_milestones
                    SET {', '.join(updates)}
                    WHERE id = %s AND group_id = %s
                    RETURNING *
                    """,
                    params,
                )
                row = cur.fetchone()
                if not row:
                    raise HTTPException(status_code=404, detail="Milestone not found.")

    return MilestoneOut(**row)


@router.delete("/{milestone_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_milestone(
    group_id: UUID,
    milestone_id: UUID,
    user: AuthenticatedUser = Depends(get_current_user),
) -> None:
    with get_db_connection() as conn:
        group = assert_group_access(conn, group_id, user)
        ensure_group_not_archived(group)
        with conn.transaction():
            with conn.cursor() as cur:
                cur.execute(
                    "DELETE FROM public.gantt_milestones WHERE id = %s AND group_id = %s",
                    (milestone_id, group_id),
                )
