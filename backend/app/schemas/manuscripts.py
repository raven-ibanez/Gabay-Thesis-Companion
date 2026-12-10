from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, Field

from app.domain.fsm import CurriculumTerm

ManuscriptStatus = Literal["submitted", "under_review", "revision_required", "approved"]
FeedbackDecision = Literal["comment", "minor_revision", "major_revision", "approved"]


class ManuscriptVersionOut(BaseModel):
    id: UUID
    group_id: UUID
    term: CurriculumTerm
    version_number: int
    chapter_scope: str
    file_name: str
    storage_path: str
    mime_type: str
    file_size_bytes: int
    checksum_sha256: str | None = None
    has_extracted_text: bool = False
    extracted_word_count: int = 0
    extraction_warning: str | None = None
    submission_notes: str | None = None
    status: ManuscriptStatus
    uploaded_by: UUID
    uploaded_by_name: str | None = None
    feedback_count: int = 0
    created_at: datetime


class ManuscriptExtractedTextResponse(BaseModel):
    version_id: UUID
    version_number: int
    file_name: str
    chapter_scope: str
    extracted_text: str
    word_count: int


class ManuscriptStatusUpdate(BaseModel):
    status: ManuscriptStatus


class SignedDownloadResponse(BaseModel):
    url: str
    expires_in: int
    file_name: str


class AdviserFeedbackOut(BaseModel):
    id: UUID
    manuscript_version_id: UUID
    group_id: UUID
    adviser_id: UUID
    adviser_name: str | None = None
    chapter: str | None = None
    section_type: str | None = None
    decision: FeedbackDecision
    comments: str
    is_resolved: bool
    resolved_at: datetime | None = None
    created_at: datetime
    updated_at: datetime


class AdviserFeedbackCreate(BaseModel):
    chapter: str | None = Field(default=None, max_length=100)
    section_type: str | None = Field(default=None, max_length=120)
    decision: FeedbackDecision = "comment"
    comments: str = Field(min_length=2, max_length=4000)


class AdviserFeedbackUpdate(BaseModel):
    chapter: str | None = Field(default=None, max_length=100)
    section_type: str | None = Field(default=None, max_length=120)
    decision: FeedbackDecision | None = None
    comments: str | None = Field(default=None, min_length=2, max_length=4000)
    is_resolved: bool | None = None
