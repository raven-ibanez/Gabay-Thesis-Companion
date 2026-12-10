from uuid import UUID

from fastapi import HTTPException, status

from app.core.rbac import is_group_member
from app.core.security import AuthenticatedUser
from app.domain.fsm import (
    FsmAction,
    FsmTransitionError,
    STATUS_LABELS,
    TERM_LABELS,
    compute_transition,
    get_allowed_actions,
    get_next_term,
    get_track,
    is_final_term,
)
from app.schemas.fsm import FsmPrerequisitesOut, FsmStateResponse, TrackStepOut


def fetch_term_prerequisites(conn, group_id: UUID, term: str) -> FsmPrerequisitesOut:
    with conn.cursor() as cur:
        cur.execute(
            """
            SELECT COUNT(*)::INT AS cnt
            FROM public.manuscript_versions
            WHERE group_id = %s AND term = %s::public.curriculum_term
            """,
            (group_id, term),
        )
        draft_cnt = cur.fetchone()["cnt"]

        cur.execute(
            """
            SELECT COUNT(*)::INT AS cnt
            FROM public.acfs
            WHERE group_id = %s
              AND term = %s::public.curriculum_term
              AND verification_status = 'verified'
            """,
            (group_id, term),
        )
        verified_acf_cnt = cur.fetchone()["cnt"]

    return FsmPrerequisitesOut(
        has_uploaded_draft=draft_cnt > 0,
        uploaded_drafts_count=draft_cnt,
        has_verified_acf=verified_acf_cnt > 0,
        verified_acfs_count=verified_acf_cnt,
    )


def build_fsm_state(
    group: dict,
    user: AuthenticatedUser,
    *,
    prerequisites: FsmPrerequisitesOut | None = None,
) -> FsmStateResponse:
    program = group["program"]
    current_term = group["current_term"]
    term_status = group["term_status"]
    track_terms = get_track(program)
    current_idx = track_terms.index(current_term)

    steps: list[TrackStepOut] = []
    for idx, term in enumerate(track_terms):
        if term_status == "archived" or idx < current_idx:
            state = "completed"
        elif idx == current_idx:
            state = "current"
        else:
            state = "upcoming"
        steps.append(TrackStepOut(term=term, label=TERM_LABELS[term], state=state))

    next_term = get_next_term(program, current_term)
    allowed_actions = get_allowed_actions(
        program=program,
        current_term=current_term,
        term_status=term_status,
        actor_role=user.role,
    )

    return FsmStateResponse(
        group_id=group["id"],
        program=program,
        current_term=current_term,
        current_term_label=TERM_LABELS[current_term],
        term_status=term_status,
        term_status_label=STATUS_LABELS[term_status],
        next_term=next_term,
        next_term_label=TERM_LABELS[next_term] if next_term else None,
        is_final_term=is_final_term(program, current_term),
        allowed_actions=allowed_actions,
        prerequisites=prerequisites,
        track=steps,
    )


def execute_fsm_transition(
    conn,
    *,
    group_id: UUID,
    user: AuthenticatedUser,
    action: FsmAction,
    post_defense_cleared: bool = False,
    remarks: str | None = None,
    rollback_to_previous_term: bool = False,
) -> dict:
    with conn.transaction():
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT * FROM public.groups
                WHERE id = %s
                FOR UPDATE
                """,
                (group_id,),
            )
            group = cur.fetchone()
            if not group:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail="Group not found.",
                )

            if user.role == "student" and not is_group_member(conn, group_id, user.id):
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail="Only members of this group can submit it for review.",
                )

            if user.role == "adviser" and group["adviser_id"] != user.id:
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail="Only the assigned adviser for this group can endorse or revoke endorsement.",
                )

            prereqs = fetch_term_prerequisites(conn, group_id, group["current_term"])

            try:
                result = compute_transition(
                    program=group["program"],
                    current_term=group["current_term"],
                    term_status=group["term_status"],
                    action=action,
                    actor_role=user.role,
                    post_defense_cleared=post_defense_cleared,
                    has_uploaded_draft=prereqs.has_uploaded_draft,
                    has_verified_acf=prereqs.has_verified_acf,
                    reason=remarks,
                    rollback_to_previous_term=rollback_to_previous_term,
                )
            except FsmTransitionError as exc:
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail=str(exc),
                ) from exc

            if result.action == "submit_for_review":
                cur.execute(
                    "UPDATE public.groups SET term_status = %s WHERE id = %s",
                    (result.to_status, group_id),
                )
            elif result.action == "endorse_for_defense":
                cur.execute(
                    """
                    UPDATE public.groups
                    SET term_status = %s,
                        endorsed_at = NOW(),
                        endorsed_by = %s
                    WHERE id = %s
                    """,
                    (result.to_status, user.id, group_id),
                )
            elif result.action == "revoke_endorsement":
                cur.execute(
                    """
                    UPDATE public.groups
                    SET term_status = %s,
                        endorsed_at = NULL,
                        endorsed_by = NULL
                    WHERE id = %s
                    """,
                    (result.to_status, group_id),
                )
            elif result.action == "advance_term":
                cur.execute(
                    """
                    UPDATE public.groups
                    SET current_term = %s,
                        term_status = %s,
                        endorsed_at = NULL,
                        endorsed_by = NULL
                    WHERE id = %s
                    """,
                    (result.to_term, result.to_status, group_id),
                )
            elif result.action == "archive_project":
                cur.execute(
                    """
                    UPDATE public.groups
                    SET term_status = %s,
                        archived_at = NOW(),
                        archived_by = %s
                    WHERE id = %s
                    """,
                    (result.to_status, user.id, group_id),
                )
            elif result.action == "rollback":
                cur.execute(
                    """
                    UPDATE public.groups
                    SET current_term = %s,
                        term_status = %s,
                        archived_at = CASE WHEN %s <> 'archived' THEN NULL ELSE archived_at END,
                        archived_by = CASE WHEN %s <> 'archived' THEN NULL ELSE archived_by END,
                        endorsed_at = CASE WHEN %s = 'in_progress' THEN NULL ELSE endorsed_at END,
                        endorsed_by = CASE WHEN %s = 'in_progress' THEN NULL ELSE endorsed_by END
                    WHERE id = %s
                    """,
                    (
                        result.to_term,
                        result.to_status,
                        result.to_status,
                        result.to_status,
                        result.to_status,
                        result.to_status,
                        group_id,
                    ),
                )

            cur.execute(
                """
                INSERT INTO public.fsm_transitions (
                    group_id, from_term, to_term, from_status, to_status,
                    action, performed_by, actor_role, post_defense_cleared, remarks
                )
                VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
                RETURNING *
                """,
                (
                    group_id,
                    result.from_term,
                    result.to_term,
                    result.from_status,
                    result.to_status,
                    result.action,
                    user.id,
                    user.role,
                    result.post_defense_cleared,
                    remarks,
                ),
            )
            transition = cur.fetchone()
            transition["performed_by_name"] = user.full_name
            return transition
