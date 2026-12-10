from uuid import UUID

from fastapi import APIRouter, Depends

from app.core.rbac import (
    assert_group_access,
    require_adviser,
    require_coordinator,
    require_student,
)
from app.core.security import AuthenticatedUser, get_current_user
from app.core.supabase_client import get_db_connection
from app.schemas.fsm import (
    FsmAdvanceRequest,
    FsmArchiveRequest,
    FsmEndorseRequest,
    FsmRevokeRequest,
    FsmRollbackRequest,
    FsmStateResponse,
    FsmSubmitReviewRequest,
    FsmTransitionOut,
)
from app.services.fsm_service import (
    build_fsm_state,
    execute_fsm_transition,
    fetch_term_prerequisites,
)

router = APIRouter(prefix="/api/groups/{group_id}/fsm", tags=["FSM Curriculum Lifecycle"])


@router.get("/state", response_model=FsmStateResponse)
def get_fsm_state(
    group_id: UUID,
    user: AuthenticatedUser = Depends(get_current_user),
) -> FsmStateResponse:
    with get_db_connection() as conn:
        group = assert_group_access(conn, group_id, user, allow_archived_read=True)
        prereqs = fetch_term_prerequisites(conn, group_id, group["current_term"])
    return build_fsm_state(group, user, prerequisites=prereqs)


@router.get("/transitions", response_model=list[FsmTransitionOut])
def list_fsm_transitions(
    group_id: UUID,
    user: AuthenticatedUser = Depends(get_current_user),
) -> list[FsmTransitionOut]:
    with get_db_connection() as conn:
        assert_group_access(conn, group_id, user, allow_archived_read=True)
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT t.*, u.full_name AS performed_by_name
                FROM public.fsm_transitions t
                LEFT JOIN public.users u ON u.id = t.performed_by
                WHERE t.group_id = %s
                ORDER BY t.created_at DESC
                """,
                (group_id,),
            )
            rows = cur.fetchall()
    return [FsmTransitionOut(**r) for r in rows]


@router.post("/submit-for-review", response_model=FsmTransitionOut)
def submit_for_adviser_review(
    group_id: UUID,
    payload: FsmSubmitReviewRequest,
    student: AuthenticatedUser = Depends(require_student),
) -> FsmTransitionOut:
    """
    Student submits the current term deliverables for adviser review.
    Guarded: requires >= 1 uploaded manuscript draft AND >= 1 verified ACF in the current term.
    """
    with get_db_connection() as conn:
        row = execute_fsm_transition(
            conn,
            group_id=group_id,
            user=student,
            action="submit_for_review",
            post_defense_cleared=False,
            remarks=payload.remarks,
        )
    return FsmTransitionOut(**row)


@router.post("/endorse", response_model=FsmTransitionOut)
def endorse_for_defense(
    group_id: UUID,
    payload: FsmEndorseRequest,
    adviser: AuthenticatedUser = Depends(require_adviser),
) -> FsmTransitionOut:
    with get_db_connection() as conn:
        row = execute_fsm_transition(
            conn,
            group_id=group_id,
            user=adviser,
            action="endorse_for_defense",
            post_defense_cleared=False,
            remarks=payload.remarks,
        )
    return FsmTransitionOut(**row)


@router.post("/revoke-endorsement", response_model=FsmTransitionOut)
def revoke_endorsement(
    group_id: UUID,
    payload: FsmRevokeRequest,
    adviser: AuthenticatedUser = Depends(require_adviser),
) -> FsmTransitionOut:
    with get_db_connection() as conn:
        row = execute_fsm_transition(
            conn,
            group_id=group_id,
            user=adviser,
            action="revoke_endorsement",
            post_defense_cleared=False,
            remarks=payload.remarks,
        )
    return FsmTransitionOut(**row)


@router.post("/advance", response_model=FsmTransitionOut)
def advance_curriculum_term(
    group_id: UUID,
    payload: FsmAdvanceRequest,
    coordinator: AuthenticatedUser = Depends(require_coordinator),
) -> FsmTransitionOut:
    with get_db_connection() as conn:
        row = execute_fsm_transition(
            conn,
            group_id=group_id,
            user=coordinator,
            action="advance_term",
            post_defense_cleared=payload.post_defense_cleared,
            remarks=payload.remarks,
        )
    return FsmTransitionOut(**row)


@router.post("/archive", response_model=FsmTransitionOut)
def archive_completed_project(
    group_id: UUID,
    payload: FsmArchiveRequest,
    coordinator: AuthenticatedUser = Depends(require_coordinator),
) -> FsmTransitionOut:
    with get_db_connection() as conn:
        row = execute_fsm_transition(
            conn,
            group_id=group_id,
            user=coordinator,
            action="archive_project",
            post_defense_cleared=payload.post_defense_cleared,
            remarks=payload.remarks,
        )
    return FsmTransitionOut(**row)


@router.post("/rollback", response_model=FsmTransitionOut)
def rollback_fsm_state(
    group_id: UUID,
    payload: FsmRollbackRequest,
    coordinator: AuthenticatedUser = Depends(require_coordinator),
) -> FsmTransitionOut:
    """
    Coordinator-only FSM rollback with mandatory written justification logged to fsm_transitions.
    """
    with get_db_connection() as conn:
        row = execute_fsm_transition(
            conn,
            group_id=group_id,
            user=coordinator,
            action="rollback",
            post_defense_cleared=False,
            remarks=payload.reason.strip(),
            rollback_to_previous_term=payload.rollback_to_previous_term,
        )
    return FsmTransitionOut(**row)
