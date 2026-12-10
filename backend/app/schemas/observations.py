from datetime import date, datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, Field

from app.domain.fsm import CurriculumTerm

AttendanceStatus = Literal["present", "partial", "absent"]


class ObservationOut(BaseModel):
    id: UUID
    group_id: UUID
    adviser_id: UUID
    adviser_name: str | None = None
    term: CurriculumTerm
    week_number: int
    observation_date: date
    attendance_status: AttendanceStatus
    progress_rating: int | None = None
    notes: str
    action_items: str | None = None
    created_at: datetime
    updated_at: datetime


class ObservationCreate(BaseModel):
    term: CurriculumTerm | None = None
    week_number: int = Field(ge=1, le=52)
    observation_date: date | None = None
    attendance_status: AttendanceStatus = "present"
    progress_rating: int | None = Field(default=None, ge=1, le=5)
    notes: str = Field(min_length=3, max_length=4000)
    action_items: str | None = Field(default=None, max_length=2000)


class ObservationUpdate(BaseModel):
    week_number: int | None = Field(default=None, ge=1, le=52)
    observation_date: date | None = None
    attendance_status: AttendanceStatus | None = None
    progress_rating: int | None = Field(default=None, ge=1, le=5)
    notes: str | None = Field(default=None, min_length=3, max_length=4000)
    action_items: str | None = Field(default=None, max_length=2000)
