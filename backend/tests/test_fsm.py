import pytest

from app.domain.fsm import (
    FsmTransitionError,
    compute_transition,
    get_allowed_actions,
    get_initial_term,
)


def test_student_submit_for_review_guards():
    # Blocked without uploaded draft
    with pytest.raises(FsmTransitionError, match="manuscript draft"):
        compute_transition(
            program="BSCS",
            current_term="thesis_1",
            term_status="in_progress",
            action="submit_for_review",
            actor_role="student",
            has_uploaded_draft=False,
            has_verified_acf=True,
        )

    # Blocked without verified ACF
    with pytest.raises(FsmTransitionError, match="verified ACF"):
        compute_transition(
            program="BSCS",
            current_term="thesis_1",
            term_status="in_progress",
            action="submit_for_review",
            actor_role="student",
            has_uploaded_draft=True,
            has_verified_acf=False,
        )

    # Succeeds when both draft and verified ACF exist
    res = compute_transition(
        program="BSCS",
        current_term="thesis_1",
        term_status="in_progress",
        action="submit_for_review",
        actor_role="student",
        has_uploaded_draft=True,
        has_verified_acf=True,
    )
    assert res.to_term == "thesis_1"
    assert res.to_status == "under_review"


def test_bscs_full_lifecycle():
    assert get_initial_term("BSCS") == "methods_of_research"

    # Term 1: Methods of Research -> Student submits -> Adviser endorses -> Coordinator advances to Thesis 1
    r0 = compute_transition(
        program="BSCS",
        current_term="methods_of_research",
        term_status="in_progress",
        action="submit_for_review",
        actor_role="student",
        has_uploaded_draft=True,
        has_verified_acf=True,
    )
    assert r0.to_status == "under_review"

    r1 = compute_transition(
        program="BSCS",
        current_term=r0.to_term,
        term_status=r0.to_status,
        action="endorse_for_defense",
        actor_role="adviser",
    )
    assert r1.to_term == "methods_of_research"
    assert r1.to_status == "endorsed_for_defense"

    r2 = compute_transition(
        program="BSCS",
        current_term=r1.to_term,
        term_status=r1.to_status,
        action="advance_term",
        actor_role="coordinator",
        post_defense_cleared=True,
    )
    assert r2.to_term == "thesis_1"
    assert r2.to_status == "in_progress"

    # Term 2: Thesis 1 -> Thesis 2
    r3 = compute_transition(
        program="BSCS",
        current_term="thesis_1",
        term_status="in_progress",
        action="endorse_for_defense",
        actor_role="adviser",
    )
    r4 = compute_transition(
        program="BSCS",
        current_term=r3.to_term,
        term_status=r3.to_status,
        action="advance_term",
        actor_role="coordinator",
        post_defense_cleared=True,
    )
    assert r4.to_term == "thesis_2"
    assert r4.to_status == "in_progress"

    # Term 3: Thesis 2 -> Endorsed -> Archived
    r5 = compute_transition(
        program="BSCS",
        current_term="thesis_2",
        term_status="in_progress",
        action="endorse_for_defense",
        actor_role="adviser",
    )
    r6 = compute_transition(
        program="BSCS",
        current_term=r5.to_term,
        term_status=r5.to_status,
        action="archive_project",
        actor_role="coordinator",
        post_defense_cleared=True,
    )
    assert r6.to_term == "thesis_2"
    assert r6.to_status == "archived"


def test_bsit_two_term_lifecycle():
    assert get_initial_term("BSIT") == "capstone_1"

    r1 = compute_transition(
        program="BSIT",
        current_term="capstone_1",
        term_status="in_progress",
        action="endorse_for_defense",
        actor_role="adviser",
    )
    r2 = compute_transition(
        program="BSIT",
        current_term=r1.to_term,
        term_status=r1.to_status,
        action="advance_term",
        actor_role="coordinator",
        post_defense_cleared=True,
    )
    assert r2.to_term == "capstone_2"
    assert r2.to_status == "in_progress"

    r3 = compute_transition(
        program="BSIT",
        current_term="capstone_2",
        term_status="in_progress",
        action="endorse_for_defense",
        actor_role="adviser",
    )
    r4 = compute_transition(
        program="BSIT",
        current_term=r3.to_term,
        term_status=r3.to_status,
        action="archive_project",
        actor_role="coordinator",
        post_defense_cleared=True,
    )
    assert r4.to_status == "archived"


def test_coordinator_rollback_requires_reason_and_role():
    # Adviser cannot roll back
    with pytest.raises(FsmTransitionError):
        compute_transition(
            program="BSIT",
            current_term="capstone_2",
            term_status="in_progress",
            action="rollback",
            actor_role="adviser",
            reason="Adviser attempting rollback",
        )

    # Missing written reason is blocked
    with pytest.raises(FsmTransitionError, match="written reason"):
        compute_transition(
            program="BSIT",
            current_term="capstone_2",
            term_status="in_progress",
            action="rollback",
            actor_role="coordinator",
            reason="no",
        )

    # Valid previous-term rollback
    res = compute_transition(
        program="BSIT",
        current_term="capstone_2",
        term_status="in_progress",
        action="rollback",
        actor_role="coordinator",
        reason="Post-defense revision matrix incomplete; reverting to Capstone 1.",
        rollback_to_previous_term=True,
    )
    assert res.from_term == "capstone_2"
    assert res.to_term == "capstone_1"
    assert res.to_status == "in_progress"

    # Valid rollback from archived
    unarchive = compute_transition(
        program="BSCS",
        current_term="thesis_2",
        term_status="archived",
        action="rollback",
        actor_role="coordinator",
        reason="Registrar requested updated hardbound approval sheet.",
    )
    assert unarchive.to_term == "thesis_2"
    assert unarchive.to_status == "endorsed_for_defense"


def test_role_boundaries_enforced():
    # Adviser cannot advance curriculum term
    with pytest.raises(FsmTransitionError):
        compute_transition(
            program="BSCS",
            current_term="methods_of_research",
            term_status="endorsed_for_defense",
            action="advance_term",
            actor_role="adviser",
            post_defense_cleared=True,
        )

    # Coordinator cannot advance without adviser endorsement
    with pytest.raises(FsmTransitionError):
        compute_transition(
            program="BSIT",
            current_term="capstone_1",
            term_status="in_progress",
            action="advance_term",
            actor_role="coordinator",
            post_defense_cleared=True,
        )

    # Coordinator cannot advance without post-defense clearance
    with pytest.raises(FsmTransitionError):
        compute_transition(
            program="BSIT",
            current_term="capstone_1",
            term_status="endorsed_for_defense",
            action="advance_term",
            actor_role="coordinator",
            post_defense_cleared=False,
        )

    # Student can only submit_for_review while in_progress
    assert (
        get_allowed_actions(
            program="BSCS",
            current_term="thesis_1",
            term_status="in_progress",
            actor_role="student",
        )
        == ["submit_for_review"]
    )
    assert (
        get_allowed_actions(
            program="BSCS",
            current_term="thesis_1",
            term_status="under_review",
            actor_role="student",
        )
        == []
    )
