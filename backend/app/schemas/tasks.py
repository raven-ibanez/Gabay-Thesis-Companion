from datetime import date, datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, Field

from app.domain.fsm import CurriculumTerm

TaskStatus = Literal["todo", "in_progress", "for_review", "done"]


class WeeklyTaskOut(BaseModel):
    id: UUID
    group_id: UUID
    milestone_id: UUID | None = None
    milestone_title: str | None = None
    term: CurriculumTerm
    week_number: int
    week_start_date: date | None = None
    title: str
    description: str | None = None
    assigned_to: UUID | None = None
    assigned_to_name: str | None = None
    status: TaskStatus
    due_date: date | None = None
    completed_at: datetime | None = None
    created_by: UUID | None = None
    created_at: datetime
    updated_at: datetime


class WeeklyTaskCreate(BaseModel):
    milestone_id: UUID | None = None
    term: CurriculumTerm | None = None
    week_number: int = Field(ge=1, le=52)
    week_start_date: date | None = None
    title: str = Field(min_length=2, max_length=240)
    description: str | None = None
    assigned_to: UUID | None = None
    status: TaskStatus = "todo"
    due_date: date | None = None


class WeeklyTaskUpdate(BaseModel):
    milestone_id: UUID | None = None
    week_number: int | None = Field(default=None, ge=1, le=52)
    week_start_date: date | None = None
    title: str | None = Field(default=None, min_length=2, max_length=240)
    description: str | None = None
    assigned_to: UUID | None = None
    status: TaskStatus | None = None
    due_date: date | None = None
