from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status

from app.core.rbac import assert_group_access, ensure_group_not_archived
from app.core.security import AuthenticatedUser, get_current_user
from app.core.supabase_client import get_db_connection
from app.domain.fsm import CurriculumTerm
from app.schemas.tasks import TaskStatus, WeeklyTaskCreate, WeeklyTaskOut, WeeklyTaskUpdate

router = APIRouter(prefix="/api/groups/{group_id}/tasks", tags=["Weekly Tasks"])


@router.get("", response_model=list[WeeklyTaskOut])
def list_weekly_tasks(
    group_id: UUID,
    term: CurriculumTerm | None = Query(default=None),
    week_number: int | None = Query(default=None, ge=1),
    task_status: TaskStatus | None = Query(default=None, alias="status"),
    milestone_id: UUID | None = Query(default=None),
    assigned_to: UUID | None = Query(default=None),
    user: AuthenticatedUser = Depends(get_current_user),
) -> list[WeeklyTaskOut]:
    conditions = ["t.group_id = %s"]
    params: list = [group_id]

    if term:
        conditions.append("t.term = %s::public.curriculum_term")
        params.append(term)
    if week_number is not None:
        conditions.append("t.week_number = %s")
        params.append(week_number)
    if task_status:
        conditions.append("t.status = %s::public.task_status")
        params.append(task_status)
    if milestone_id:
        conditions.append("t.milestone_id = %s")
        params.append(milestone_id)
    if assigned_to:
        conditions.append("t.assigned_to = %s")
        params.append(assigned_to)

    with get_db_connection() as conn:
        assert_group_access(conn, group_id, user, allow_archived_read=True)
        with conn.cursor() as cur:
            cur.execute(
                f"""
                SELECT t.*,
                       m.title AS milestone_title,
                       u.full_name AS assigned_to_name
                FROM public.weekly_tasks t
                LEFT JOIN public.gantt_milestones m ON m.id = t.milestone_id
                LEFT JOIN public.users u ON u.id = t.assigned_to
                WHERE {' AND '.join(conditions)}
                ORDER BY t.week_number ASC, t.due_date ASC NULLS LAST, t.created_at ASC
                """,
                params,
            )
            rows = cur.fetchall()

    return [WeeklyTaskOut(**r) for r in rows]


@router.post("", response_model=WeeklyTaskOut, status_code=status.HTTP_201_CREATED)
def create_weekly_task(
    group_id: UUID,
    payload: WeeklyTaskCreate,
    user: AuthenticatedUser = Depends(get_current_user),
) -> WeeklyTaskOut:
    with get_db_connection() as conn:
        group = assert_group_access(conn, group_id, user)
        ensure_group_not_archived(group)
        target_term = payload.term or group["current_term"]

        with conn.transaction():
            with conn.cursor() as cur:
                cur.execute(
                    """
                    INSERT INTO public.weekly_tasks (
                        group_id, milestone_id, term, week_number, week_start_date,
                        title, description, assigned_to, status, due_date,
                        completed_at, created_by
                    )
                    VALUES (
                        %s, %s, %s::public.curriculum_term, %s, %s,
                        %s, %s, %s, %s::public.task_status, %s,
                        CASE WHEN %s = 'done' THEN NOW() ELSE NULL END, %s
                    )
                    RETURNING id
                    """,
                    (
                        group_id,
                        payload.milestone_id,
                        target_term,
                        payload.week_number,
                        payload.week_start_date,
                        payload.title.strip(),
                        payload.description,
                        payload.assigned_to,
                        payload.status,
                        payload.due_date,
                        payload.status,
                        user.id,
                    ),
                )
                task_id = cur.fetchone()["id"]
                cur.execute(
                    """
                    SELECT t.*, m.title AS milestone_title, u.full_name AS assigned_to_name
                    FROM public.weekly_tasks t
                    LEFT JOIN public.gantt_milestones m ON m.id = t.milestone_id
                    LEFT JOIN public.users u ON u.id = t.assigned_to
                    WHERE t.id = %s
                    """,
                    (task_id,),
                )
                row = cur.fetchone()

    return WeeklyTaskOut(**row)


@router.patch("/{task_id}", response_model=WeeklyTaskOut)
def update_weekly_task(
    group_id: UUID,
    task_id: UUID,
    payload: WeeklyTaskUpdate,
    user: AuthenticatedUser = Depends(get_current_user),
) -> WeeklyTaskOut:
    with get_db_connection() as conn:
        group = assert_group_access(conn, group_id, user)
        ensure_group_not_archived(group)

        updates: list[str] = []
        params: list = []
        if payload.milestone_id is not None:
            updates.append("milestone_id = %s")
            params.append(payload.milestone_id)
        if payload.week_number is not None:
            updates.append("week_number = %s")
            params.append(payload.week_number)
        if payload.week_start_date is not None:
            updates.append("week_start_date = %s")
            params.append(payload.week_start_date)
        if payload.title is not None:
            updates.append("title = %s")
            params.append(payload.title.strip())
        if payload.description is not None:
            updates.append("description = %s")
            params.append(payload.description)
        if payload.assigned_to is not None:
            updates.append("assigned_to = %s")
            params.append(payload.assigned_to)
        if payload.due_date is not None:
            updates.append("due_date = %s")
            params.append(payload.due_date)
        if payload.status is not None:
            updates.append("status = %s::public.task_status")
            params.append(payload.status)
            if payload.status == "done":
                updates.append("completed_at = COALESCE(completed_at, NOW())")
            else:
                updates.append("completed_at = NULL")

        if not updates:
            raise HTTPException(status_code=400, detail="No fields supplied for update.")

        params.extend([task_id, group_id])
        with conn.transaction():
            with conn.cursor() as cur:
                cur.execute(
                    f"""
                    UPDATE public.weekly_tasks
                    SET {', '.join(updates)}
                    WHERE id = %s AND group_id = %s
                    RETURNING id
                    """,
                    params,
                )
                if not cur.fetchone():
                    raise HTTPException(status_code=404, detail="Weekly task not found.")

                cur.execute(
                    """
                    SELECT t.*, m.title AS milestone_title, u.full_name AS assigned_to_name
                    FROM public.weekly_tasks t
                    LEFT JOIN public.gantt_milestones m ON m.id = t.milestone_id
                    LEFT JOIN public.users u ON u.id = t.assigned_to
                    WHERE t.id = %s
                    """,
                    (task_id,),
                )
                row = cur.fetchone()

    return WeeklyTaskOut(**row)


@router.delete("/{task_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_weekly_task(
    group_id: UUID,
    task_id: UUID,
    user: AuthenticatedUser = Depends(get_current_user),
) -> None:
    with get_db_connection() as conn:
        group = assert_group_access(conn, group_id, user)
        ensure_group_not_archived(group)
        with conn.transaction():
            with conn.cursor() as cur:
                cur.execute(
                    "DELETE FROM public.weekly_tasks WHERE id = %s AND group_id = %s",
                    (task_id, group_id),
                )
