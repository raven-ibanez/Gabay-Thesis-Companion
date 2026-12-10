from uuid import UUID

from pydantic import BaseModel

from app.domain.fsm import CurriculumTerm, ProgramType, TermStatus


class MilestoneMetrics(BaseModel):
    total: int
    not_started: int
    in_progress: int
    completed: int
    delayed: int
    average_progress_percent: float


class WeeklyTaskMetrics(BaseModel):
    total: int
    todo: int
    in_progress: int
    for_review: int
    done: int
    completion_rate_percent: float


class AcfComplianceMetrics(BaseModel):
    total_uploaded: int
    verified: int
    pending: int
    rejected: int
    verification_rate_percent: float


class GroupAnalyticsResponse(BaseModel):
    group_id: UUID
    group_code: str
    title: str
    program: ProgramType
    current_term: CurriculumTerm
    term_status: TermStatus
    milestones: MilestoneMetrics
    weekly_tasks: WeeklyTaskMetrics
    acfs: AcfComplianceMetrics
    manuscript_versions_count: int
    observations_count: int


class OverviewAnalyticsResponse(BaseModel):
    total_groups: int
    by_program: dict[str, int]
    by_term: dict[str, int]
    by_status: dict[str, int]
    groups: list[GroupAnalyticsResponse]
