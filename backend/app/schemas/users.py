from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, EmailStr, Field

from app.domain.fsm import ProgramType, RoleName


class UserOut(BaseModel):
    id: UUID
    email: EmailStr
    full_name: str
    role: RoleName
    institutional_id: str | None = None
    program: ProgramType | None = None
    is_active: bool
    created_at: datetime | None = None


class UserCreate(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    full_name: str = Field(min_length=2, max_length=160)
    role: RoleName
    institutional_id: str | None = Field(default=None, max_length=64)
    program: ProgramType | None = None


class UserUpdate(BaseModel):
    full_name: str | None = Field(default=None, min_length=2, max_length=160)
    role: RoleName | None = None
    institutional_id: str | None = Field(default=None, max_length=64)
    program: ProgramType | None = None
    is_active: bool | None = None


class AuthMeResponse(BaseModel):
    user: UserOut
    groups: list[dict]
