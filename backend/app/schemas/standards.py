from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, Field

from app.domain.fsm import CurriculumTerm

StandardProgramScope = Literal["BSCS", "BSIT", "ALL"]


class ResearchStandardOut(BaseModel):
    id: UUID
    program: StandardProgramScope
    term: CurriculumTerm | None = None
    chapter: str
    section_type: str
    criterion: str
    description: str
    rubric_weight: float
    is_mandatory: bool
    sort_order: int
    is_active: bool
    created_by: UUID | None = None
    created_at: datetime
    updated_at: datetime


class ResearchStandardCreate(BaseModel):
    program: StandardProgramScope = "ALL"
    term: CurriculumTerm | None = None
    chapter: str = Field(min_length=2, max_length=100)
    section_type: str = Field(min_length=2, max_length=120)
    criterion: str = Field(min_length=2, max_length=200)
    description: str = Field(min_length=5, max_length=3000)
    rubric_weight: float = Field(default=1.0, ge=0.0, le=100.0)
    is_mandatory: bool = True
    sort_order: int = 0
    is_active: bool = True


class ResearchStandardUpdate(BaseModel):
    program: StandardProgramScope | None = None
    term: CurriculumTerm | None = None
    chapter: str | None = Field(default=None, min_length=2, max_length=100)
    section_type: str | None = Field(default=None, min_length=2, max_length=120)
    criterion: str | None = Field(default=None, min_length=2, max_length=200)
    description: str | None = Field(default=None, min_length=5, max_length=3000)
    rubric_weight: float | None = Field(default=None, ge=0.0, le=100.0)
    is_mandatory: bool | None = None
    sort_order: int | None = None
    is_active: bool | None = None
