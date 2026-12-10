from dataclasses import dataclass
from typing import Literal

ProgramType = Literal["BSCS", "BSIT"]
CurriculumTerm = Literal[
    "methods_of_research",
    "thesis_1",
    "thesis_2",
    "capstone_1",
    "capstone_2",
]
TermStatus = Literal[
    "in_progress",
    "under_review",
    "endorsed_for_defense",
    "defense_cleared",
    "archived",
]
FsmAction = Literal[
    "submit_for_review",
    "endorse_for_defense",
    "revoke_endorsement",
    "verify_defense_clearance",
    "advance_term",
    "archive_project",
    "rollback",
]
RoleName = Literal["student", "adviser", "coordinator"]

CURRICULUM_TRACKS: dict[ProgramType, tuple[CurriculumTerm, ...]] = {
    "BSCS": ("methods_of_research", "thesis_1", "thesis_2"),
    "BSIT": ("capstone_1", "capstone_2"),
}

TERM_LABELS: dict[CurriculumTerm, str] = {
    "methods_of_research": "Methods of Research",
    "thesis_1": "Thesis 1",
    "thesis_2": "Thesis 2",
    "capstone_1": "Capstone 1",
    "capstone_2": "Capstone 2",
}

STATUS_LABELS: dict[TermStatus, str] = {
    "in_progress": "In Progress",
    "under_review": "Submitted for Review",
    "endorsed_for_defense": "Endorsed / Ready for Defense",
    "defense_cleared": "Post-Defense Cleared",
    "archived": "Archived / Completed",
}


class FsmTransitionError(ValueError):
    """Raised when a requested FSM state transition violates curriculum or role rules."""


@dataclass(frozen=True)
class TransitionResult:
    from_term: CurriculumTerm
    to_term: CurriculumTerm
    from_status: TermStatus
    to_status: TermStatus
    action: FsmAction
    post_defense_cleared: bool


def get_initial_term(program: ProgramType) -> CurriculumTerm:
    return CURRICULUM_TRACKS[program][0]


def get_track(program: ProgramType) -> tuple[CurriculumTerm, ...]:
    return CURRICULUM_TRACKS[program]


def get_next_term(program: ProgramType, current_term: CurriculumTerm) -> CurriculumTerm | None:
    track = CURRICULUM_TRACKS[program]
    if current_term not in track:
        raise FsmTransitionError(
            f"Term '{current_term}' does not belong to program track '{program}'."
        )
    idx = track.index(current_term)
    if idx + 1 < len(track):
        return track[idx + 1]
    return None


def get_previous_term(program: ProgramType, current_term: CurriculumTerm) -> CurriculumTerm | None:
    track = CURRICULUM_TRACKS[program]
    if current_term not in track:
        raise FsmTransitionError(
            f"Term '{current_term}' does not belong to program track '{program}'."
        )
    idx = track.index(current_term)
    if idx > 0:
        return track[idx - 1]
    return None


def is_final_term(program: ProgramType, current_term: CurriculumTerm) -> bool:
    return get_next_term(program, current_term) is None


def get_allowed_actions(
    *,
    program: ProgramType,
    current_term: CurriculumTerm,
    term_status: TermStatus,
    actor_role: RoleName,
) -> list[FsmAction]:
    if actor_role == "student":
        if term_status == "in_progress":
            return ["submit_for_review"]
        return []

    if actor_role == "adviser":
        if term_status in ("in_progress", "under_review"):
            return ["endorse_for_defense"]
        if term_status == "endorsed_for_defense":
            return ["revoke_endorsement"]
        return []

    if actor_role == "coordinator":
        actions: list[FsmAction] = []
        if term_status in ("endorsed_for_defense", "defense_cleared"):
            if is_final_term(program, current_term):
                actions.append("archive_project")
            else:
                actions.append("advance_term")
        # Coordinator can roll back any non-initial state with a written reason
        can_rollback = (
            term_status != "in_progress"
            or get_previous_term(program, current_term) is not None
        )
        if can_rollback:
            actions.append("rollback")
        return actions

    return []


def compute_transition(
    *,
    program: ProgramType,
    current_term: CurriculumTerm,
    term_status: TermStatus,
    action: FsmAction,
    actor_role: RoleName,
    post_defense_cleared: bool = False,
    has_uploaded_draft: bool = True,
    has_verified_acf: bool = True,
    reason: str | None = None,
    rollback_to_previous_term: bool = False,
) -> TransitionResult:
    track = CURRICULUM_TRACKS.get(program)
    if not track or current_term not in track:
        raise FsmTransitionError(
            f"Invalid curriculum state: program={program}, term={current_term}."
        )

    # Coordinator rollback is the ONLY transition permitted on an archived group
    if term_status == "archived" and action != "rollback":
        raise FsmTransitionError(
            "Archived projects cannot undergo further FSM transitions without a Coordinator rollback."
        )

    if action == "submit_for_review":
        if actor_role != "student":
            raise FsmTransitionError(
                "Only group students submit the current term deliverables for adviser review."
            )
        if term_status != "in_progress":
            raise FsmTransitionError(
                f"Cannot submit for review while status is '{term_status}'. Expected 'in_progress'."
            )
        if not has_uploaded_draft:
            raise FsmTransitionError(
                "Cannot move to review without at least one uploaded manuscript draft for the current term."
            )
        if not has_verified_acf:
            raise FsmTransitionError(
                "Cannot move to review without at least one adviser-verified ACF for the current term."
            )
        return TransitionResult(
            from_term=current_term,
            to_term=current_term,
            from_status=term_status,
            to_status="under_review",
            action=action,
            post_defense_cleared=False,
        )

    if action == "endorse_for_defense":
        if actor_role != "adviser":
            raise FsmTransitionError("Only the assigned adviser can endorse a group for defense.")
        if term_status not in ("in_progress", "under_review"):
            raise FsmTransitionError(
                f"Cannot endorse a group while status is '{term_status}'. Expected 'in_progress' or 'under_review'."
            )
        return TransitionResult(
            from_term=current_term,
            to_term=current_term,
            from_status=term_status,
            to_status="endorsed_for_defense",
            action=action,
            post_defense_cleared=False,
        )

    if action == "revoke_endorsement":
        if actor_role != "adviser":
            raise FsmTransitionError("Only the assigned adviser can revoke defense endorsement.")
        if term_status != "endorsed_for_defense":
            raise FsmTransitionError(
                "Can only revoke endorsement when status is 'endorsed_for_defense'."
            )
        return TransitionResult(
            from_term=current_term,
            to_term=current_term,
            from_status=term_status,
            to_status="in_progress",
            action=action,
            post_defense_cleared=False,
        )

    if action == "advance_term":
        if actor_role != "coordinator":
            raise FsmTransitionError(
                "Only a coordinator can officially advance a group to the next curriculum term."
            )
        if term_status not in ("endorsed_for_defense", "defense_cleared"):
            raise FsmTransitionError(
                "Group must be endorsed by its adviser before advancing to the next term."
            )
        if not post_defense_cleared:
            raise FsmTransitionError(
                "Post-defense clearance must be verified before advancing to the next term."
            )
        next_term = get_next_term(program, current_term)
        if next_term is None:
            raise FsmTransitionError(
                f"'{TERM_LABELS[current_term]}' is the final term for {program}. Archive the project instead."
            )
        return TransitionResult(
            from_term=current_term,
            to_term=next_term,
            from_status=term_status,
            to_status="in_progress",
            action=action,
            post_defense_cleared=True,
        )

    if action == "archive_project":
        if actor_role != "coordinator":
            raise FsmTransitionError("Only a coordinator can archive a completed project.")
        if not is_final_term(program, current_term):
            raise FsmTransitionError(
                f"Cannot archive during '{TERM_LABELS[current_term]}'. Complete the final term first."
            )
        if term_status not in ("endorsed_for_defense", "defense_cleared"):
            raise FsmTransitionError(
                "Final-term adviser endorsement is required before archiving."
            )
        if not post_defense_cleared:
            raise FsmTransitionError(
                "Post-defense clearance must be verified before archiving."
            )
        return TransitionResult(
            from_term=current_term,
            to_term=current_term,
            from_status=term_status,
            to_status="archived",
            action=action,
            post_defense_cleared=True,
        )

    if action == "rollback":
        if actor_role != "coordinator":
            raise FsmTransitionError("Only a coordinator may execute an FSM rollback.")
        if not reason or len(reason.strip()) < 5:
            raise FsmTransitionError(
                "A written reason (minimum 5 characters) is mandatory for FSM rollback."
            )

        if rollback_to_previous_term:
            prev_term = get_previous_term(program, current_term)
            if prev_term is None:
                raise FsmTransitionError(
                    f"'{TERM_LABELS[current_term]}' is the first term for {program}; cannot roll back to a previous term."
                )
            return TransitionResult(
                from_term=current_term,
                to_term=prev_term,
                from_status=term_status,
                to_status="in_progress",
                action=action,
                post_defense_cleared=False,
            )

        if term_status == "archived":
            return TransitionResult(
                from_term=current_term,
                to_term=current_term,
                from_status=term_status,
                to_status="endorsed_for_defense",
                action=action,
                post_defense_cleared=False,
            )
        if term_status in ("endorsed_for_defense", "defense_cleared", "under_review"):
            return TransitionResult(
                from_term=current_term,
                to_term=current_term,
                from_status=term_status,
                to_status="in_progress",
                action=action,
                post_defense_cleared=False,
            )

        # Already in_progress -> fall back to previous term if one exists
        prev_term = get_previous_term(program, current_term)
        if prev_term is None:
            raise FsmTransitionError(
                "Group is already at the initial term and in_progress status; nothing to roll back."
            )
        return TransitionResult(
            from_term=current_term,
            to_term=prev_term,
            from_status=term_status,
            to_status="in_progress",
            action=action,
            post_defense_cleared=False,
        )

    raise FsmTransitionError(f"Unsupported FSM action: '{action}'.")
