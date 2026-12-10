from datetime import date, datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, Field, model_validator

from app.domain.fsm import CurriculumTerm

MilestoneStatus = Literal["not_started", "in_progress", "completed", "delayed"]


class MilestoneOut(BaseModel):
    id: UUID
    group_id: UUID
    term: CurriculumTerm
    title: str
    description: str | None = None
    start_date: date
    end_date: date
    status: MilestoneStatus
    progress_percent: int
    sort_order: int
    created_by: UUID | None = None
    created_at: datetime
    updated_at: datetime


class MilestoneCreate(BaseModel):
    term: CurriculumTerm | None = None
    title: str = Field(min_length=2, max_length=200)
    description: str | None = None
    start_date: date
    end_date: date
    status: MilestoneStatus = "not_started"
    progress_percent: int = Field(default=0, ge=0, le=100)
    sort_order: int = 0

    @model_validator(mode="after")
    def validate_dates(self) -> "MilestoneCreate":
        if self.end_date < self.start_date:
            raise ValueError("end_date must be on or after start_date.")
        return self


class MilestoneUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=2, max_length=200)
    description: str | None = None
    start_date: date | None = None
    end_date: date | None = None
    status: MilestoneStatus | None = None
    progress_percent: int | None = Field(default=None, ge=0, le=100)
    sort_order: int | None = None
