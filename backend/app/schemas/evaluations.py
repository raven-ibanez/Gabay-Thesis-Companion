from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, Field, model_validator

from app.domain.fsm import CurriculumTerm, ProgramType


class EvaluationAnalyzeRequest(BaseModel):
    group_id: UUID
    manuscript_version_id: UUID | None = None
    program: ProgramType
    term: CurriculumTerm | None = None
    chapter: str = Field(min_length=2, max_length=100, examples=["Chapter 1"])
    section_type: str = Field(
        min_length=2,
        max_length=120,
        examples=["Statement of the Problem"],
    )
    excerpt_text: str | None = Field(
        default=None,
        max_length=40000,
        description="Draft excerpt text. Optional if manuscript_version_id has extracted_text stored.",
    )

    @model_validator(mode="after")
    def require_excerpt_or_version(self) -> "EvaluationAnalyzeRequest":
        has_text = bool(self.excerpt_text and len(self.excerpt_text.strip()) >= 10)
        if not has_text and not self.manuscript_version_id:
            raise ValueError(
                "Provide either excerpt_text (min 10 chars) or a manuscript_version_id with extracted text."
            )
        return self


class RetrievedStandardUsed(BaseModel):
    standard_id: UUID
    program_scope: str
    chapter: str
    section_type: str
    criterion: str
    description: str
    rubric_weight: float
    is_mandatory: bool


class StandardEvaluationFinding(BaseModel):
    standard_id: UUID
    program_scope: str
    chapter: str
    section_type: str
    criterion: str
    standard_description: str
    rubric_weight: float
    is_mandatory: bool
    status: Literal["mock_pass", "mock_needs_review"]
    feedback: str
    suggested_action: str


class EvaluationAnalyzeResponse(BaseModel):
    model: str = "qwen-2.5-mock"
    is_mock: bool = True
    retrieval_mode: str = "deterministic_sql"
    group_id: UUID
    manuscript_version_id: UUID | None = None
    program: ProgramType
    term: CurriculumTerm | None = None
    chapter: str
    section_type: str
    excerpt_word_count: int
    matched_standards_count: int
    strengths: list[str]
    missing_elements: list[str]
    alignment_notes: list[str]
    retrieved_standards_used: list[RetrievedStandardUsed]
    findings: list[StandardEvaluationFinding]
    assembled_prompt_preview: str
    summary: str
    analyzed_at: datetime
