from datetime import date, datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, Field

from app.domain.fsm import CurriculumTerm

AcfVerificationStatus = Literal["pending", "verified", "rejected"]


class AcfOut(BaseModel):
    id: UUID
    group_id: UUID
    term: CurriculumTerm
    consultation_number: int
    consultation_date: date
    topic_summary: str
    file_name: str
    storage_path: str
    mime_type: str
    file_size_bytes: int
    uploaded_by: UUID
    uploaded_by_name: str | None = None
    verification_status: AcfVerificationStatus
    verified_by: UUID | None = None
    verified_by_name: str | None = None
    verified_at: datetime | None = None
    verification_remarks: str | None = None
    created_at: datetime
    updated_at: datetime


class AcfVerifyRequest(BaseModel):
    verification_status: Literal["verified", "rejected"]
    verification_remarks: str | None = Field(default=None, max_length=1000)
