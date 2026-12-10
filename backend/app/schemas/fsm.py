from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, Field

from app.domain.fsm import CurriculumTerm, FsmAction, ProgramType, TermStatus


class TrackStepOut(BaseModel):
    term: CurriculumTerm
    label: str
    state: str  # 'completed' | 'current' | 'upcoming'


class FsmPrerequisitesOut(BaseModel):
    has_uploaded_draft: bool
    uploaded_drafts_count: int
    has_verified_acf: bool
    verified_acfs_count: int


class FsmStateResponse(BaseModel):
    group_id: UUID
    program: ProgramType
    current_term: CurriculumTerm
    current_term_label: str
    term_status: TermStatus
    term_status_label: str
    next_term: CurriculumTerm | None
    next_term_label: str | None
    is_final_term: bool
    allowed_actions: list[FsmAction]
    prerequisites: FsmPrerequisitesOut | None = None
    track: list[TrackStepOut]


class FsmSubmitReviewRequest(BaseModel):
    remarks: str | None = Field(default=None, max_length=1000)


class FsmEndorseRequest(BaseModel):
    remarks: str | None = Field(default=None, max_length=1000)


class FsmRevokeRequest(BaseModel):
    remarks: str = Field(min_length=3, max_length=1000)


class FsmAdvanceRequest(BaseModel):
    post_defense_cleared: bool = Field(
        description="Coordinator confirmation that post-defense clearance requirements are satisfied."
    )
    remarks: str | None = Field(default=None, max_length=1000)


class FsmArchiveRequest(BaseModel):
    post_defense_cleared: bool = Field(
        description="Coordinator confirmation that final defense clearance and final manuscript requirements are satisfied."
    )
    remarks: str | None = Field(default=None, max_length=1000)


class FsmRollbackRequest(BaseModel):
    reason: str = Field(
        min_length=5,
        max_length=1000,
        description="Mandatory written justification for Coordinator rollback.",
    )
    rollback_to_previous_term: bool = Field(
        default=False,
        description="If true, rolls the group back to the previous curriculum term in the track.",
    )


class FsmTransitionOut(BaseModel):
    id: UUID
    group_id: UUID
    from_term: CurriculumTerm
    to_term: CurriculumTerm
    from_status: TermStatus
    to_status: TermStatus
    action: FsmAction
    performed_by: UUID
    performed_by_name: str | None = None
    actor_role: str
    post_defense_cleared: bool
    remarks: str | None = None
    created_at: datetime
