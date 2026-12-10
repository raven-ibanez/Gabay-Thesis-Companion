from datetime import date
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status

from app.core.rbac import (
    assert_assigned_adviser_or_coordinator,
    assert_group_access,
    ensure_group_not_archived,
)
from app.core.security import AuthenticatedUser, get_current_user
from app.core.supabase_client import get_db_connection
from app.domain.fsm import CurriculumTerm
from app.schemas.observations import ObservationCreate, ObservationOut, ObservationUpdate

router = APIRouter(
    prefix="/api/groups/{group_id}/observations",
    tags=["Advisee Observations"],
)


@router.get("", response_model=list[ObservationOut])
def list_observations(
    group_id: UUID,
    term: CurriculumTerm | None = Query(default=None),
    week_number: int | None = Query(default=None, ge=1),
    user: AuthenticatedUser = Depends(get_current_user),
) -> list[ObservationOut]:
    conditions = ["o.group_id = %s"]
    params: list = [group_id]

    if term:
        conditions.append("o.term = %s::public.curriculum_term")
        params.append(term)
    if week_number is not None:
        conditions.append("o.week_number = %s")
        params.append(week_number)

    with get_db_connection() as conn:
        assert_group_access(conn, group_id, user, allow_archived_read=True)
        with conn.cursor() as cur:
            cur.execute(
                f"""
                SELECT o.*, u.full_name AS adviser_name
                FROM public.advisee_observations o
                LEFT JOIN public.users u ON u.id = o.adviser_id
                WHERE {' AND '.join(conditions)}
                ORDER BY o.week_number DESC, o.observation_date DESC
                """,
                params,
            )
            rows = cur.fetchall()

    return [ObservationOut(**r) for r in rows]


@router.post("", response_model=ObservationOut, status_code=status.HTTP_201_CREATED)
def create_observation(
    group_id: UUID,
    payload: ObservationCreate,
    user: AuthenticatedUser = Depends(get_current_user),
) -> ObservationOut:
    with get_db_connection() as conn:
        group = assert_assigned_adviser_or_coordinator(
            conn, group_id, user, coordinator_allowed=False
        )
        ensure_group_not_archived(group)
        target_term = payload.term or group["current_term"]

        with conn.transaction():
            with conn.cursor() as cur:
                cur.execute(
                    """
                    INSERT INTO public.advisee_observations (
                        group_id, adviser_id, term, week_number, observation_date,
                        attendance_status, progress_rating, notes, action_items
                    )
                    VALUES (%s, %s, %s::public.curriculum_term, %s, %s, %s, %s, %s, %s)
                    RETURNING *
                    """,
                    (
                        group_id,
                        user.id,
                        target_term,
                        payload.week_number,
                        payload.observation_date or date.today(),
                        payload.attendance_status,
                        payload.progress_rating,
                        payload.notes.strip(),
                        payload.action_items,
                    ),
                )
                row = cur.fetchone()
                row["adviser_name"] = user.full_name

    return ObservationOut(**row)


@router.patch("/{observation_id}", response_model=ObservationOut)
def update_observation(
    group_id: UUID,
    observation_id: UUID,
    payload: ObservationUpdate,
    user: AuthenticatedUser = Depends(get_current_user),
) -> ObservationOut:
    with get_db_connection() as conn:
        group = assert_assigned_adviser_or_coordinator(
            conn, group_id, user, coordinator_allowed=True
        )
        ensure_group_not_archived(group)

        updates: list[str] = []
        params: list = []
        if payload.week_number is not None:
            updates.append("week_number = %s")
            params.append(payload.week_number)
        if payload.observation_date is not None:
            updates.append("observation_date = %s")
            params.append(payload.observation_date)
        if payload.attendance_status is not None:
            updates.append("attendance_status = %s")
            params.append(payload.attendance_status)
        if payload.progress_rating is not None:
            updates.append("progress_rating = %s")
            params.append(payload.progress_rating)
        if payload.notes is not None:
            updates.append("notes = %s")
            params.append(payload.notes.strip())
        if payload.action_items is not None:
            updates.append("action_items = %s")
            params.append(payload.action_items)

        if not updates:
            raise HTTPException(status_code=400, detail="No fields supplied for update.")

        params.extend([observation_id, group_id])
        with conn.transaction():
            with conn.cursor() as cur:
                cur.execute(
                    f"""
                    UPDATE public.advisee_observations
                    SET {', '.join(updates)}
                    WHERE id = %s AND group_id = %s
                    RETURNING id
                    """,
                    params,
                )
                if not cur.fetchone():
                    raise HTTPException(status_code=404, detail="Observation not found.")

                cur.execute(
                    """
                    SELECT o.*, u.full_name AS adviser_name
                    FROM public.advisee_observations o
                    LEFT JOIN public.users u ON u.id = o.adviser_id
                    WHERE o.id = %s
                    """,
                    (observation_id,),
                )
                row = cur.fetchone()

    return ObservationOut(**row)
