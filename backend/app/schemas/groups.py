from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, Field

from app.domain.fsm import CurriculumTerm, ProgramType, TermStatus


class GroupMemberOut(BaseModel):
    id: UUID
    student_id: UUID
    full_name: str
    email: str
    institutional_id: str | None = None
    is_leader: bool
    joined_at: datetime


class GroupOut(BaseModel):
    id: UUID
    group_code: str
    title: str
    abstract: str | None = None
    program: ProgramType
    academic_year: str
    current_term: CurriculumTerm
    current_term_label: str
    term_status: TermStatus
    term_status_label: str
    adviser_id: UUID | None = None
    adviser_name: str | None = None
    adviser_email: str | None = None
    coordinator_id: UUID | None = None
    endorsed_at: datetime | None = None
    archived_at: datetime | None = None
    created_at: datetime
    updated_at: datetime
    members: list[GroupMemberOut] = []


class GroupCreate(BaseModel):
    group_code: str = Field(min_length=3, max_length=64)
    title: str = Field(min_length=3, max_length=300)
    abstract: str | None = None
    program: ProgramType
    academic_year: str = Field(min_length=4, max_length=32, examples=["2026-2027"])
    adviser_id: UUID | None = None
    student_ids: list[UUID] = []
    leader_student_id: UUID | None = None


class GroupUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=3, max_length=300)
    abstract: str | None = None
    academic_year: str | None = Field(default=None, min_length=4, max_length=32)
    adviser_id: UUID | None = None


class GroupMemberAdd(BaseModel):
    student_id: UUID
    is_leader: bool = False


class GroupAdviserAssign(BaseModel):
    adviser_id: UUID | None = None
