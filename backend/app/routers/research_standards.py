from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status

from app.core.rbac import require_coordinator
from app.core.security import AuthenticatedUser, get_current_user
from app.core.supabase_client import get_db_connection
from app.domain.fsm import CurriculumTerm
from app.schemas.standards import (
    ResearchStandardCreate,
    ResearchStandardOut,
    ResearchStandardUpdate,
    StandardProgramScope,
)

router = APIRouter(tags=["Research Standards"])


@router.get("", response_model=list[ResearchStandardOut])
def list_research_standards(
    program: StandardProgramScope | None = Query(default=None),
    term: CurriculumTerm | None = Query(default=None),
    chapter: str | None = Query(default=None),
    section_type: str | None = Query(default=None),
    include_inactive: bool = Query(default=False),
    user: AuthenticatedUser = Depends(get_current_user),
) -> list[ResearchStandardOut]:
    conditions: list[str] = ["TRUE"]
    params: list = []

    if not (include_inactive and user.role == "coordinator"):
        conditions.append("is_active = TRUE")
    if program:
        if program == "ALL":
            conditions.append("program = 'ALL'")
        else:
            conditions.append("program IN (%s, 'ALL')")
            params.append(program)
    if term:
        conditions.append("(term IS NULL OR term = %s::public.curriculum_term)")
        params.append(term)
    if chapter:
        conditions.append("LOWER(TRIM(chapter)) = LOWER(TRIM(%s))")
        params.append(chapter)
    if section_type:
        conditions.append("LOWER(TRIM(section_type)) = LOWER(TRIM(%s))")
        params.append(section_type)

    with get_db_connection() as conn:
        with conn.cursor() as cur:
            cur.execute(
                f"""
                SELECT * FROM public.research_standards
                WHERE {' AND '.join(conditions)}
                ORDER BY chapter ASC, section_type ASC, sort_order ASC, created_at ASC
                """,
                params,
            )
            rows = cur.fetchall()

    return [ResearchStandardOut(**r) for r in rows]


@router.post("", response_model=ResearchStandardOut, status_code=status.HTTP_201_CREATED)
def create_research_standard(
    payload: ResearchStandardCreate,
    coordinator: AuthenticatedUser = Depends(require_coordinator),
) -> ResearchStandardOut:
    with get_db_connection() as conn:
        with conn.transaction():
            with conn.cursor() as cur:
                cur.execute(
                    """
                    INSERT INTO public.research_standards (
                        program, term, chapter, section_type, criterion, description,
                        rubric_weight, is_mandatory, sort_order, is_active, created_by
                    )
                    VALUES (%s, %s::public.curriculum_term, %s, %s, %s, %s, %s, %s, %s, %s, %s)
                    RETURNING *
                    """,
                    (
                        payload.program,
                        payload.term,
                        payload.chapter.strip(),
                        payload.section_type.strip(),
                        payload.criterion.strip(),
                        payload.description.strip(),
                        payload.rubric_weight,
                        payload.is_mandatory,
                        payload.sort_order,
                        payload.is_active,
                        coordinator.id,
                    ),
                )
                row = cur.fetchone()

    return ResearchStandardOut(**row)


@router.patch("/{standard_id}", response_model=ResearchStandardOut)
def update_research_standard(
    standard_id: UUID,
    payload: ResearchStandardUpdate,
    _: AuthenticatedUser = Depends(require_coordinator),
) -> ResearchStandardOut:
    updates: list[str] = []
    params: list = []

    if payload.program is not None:
        updates.append("program = %s")
        params.append(payload.program)
    if payload.term is not None:
        updates.append("term = %s::public.curriculum_term")
        params.append(payload.term)
    if payload.chapter is not None:
        updates.append("chapter = %s")
        params.append(payload.chapter.strip())
    if payload.section_type is not None:
        updates.append("section_type = %s")
        params.append(payload.section_type.strip())
    if payload.criterion is not None:
        updates.append("criterion = %s")
        params.append(payload.criterion.strip())
    if payload.description is not None:
        updates.append("description = %s")
        params.append(payload.description.strip())
    if payload.rubric_weight is not None:
        updates.append("rubric_weight = %s")
        params.append(payload.rubric_weight)
    if payload.is_mandatory is not None:
        updates.append("is_mandatory = %s")
        params.append(payload.is_mandatory)
    if payload.sort_order is not None:
        updates.append("sort_order = %s")
        params.append(payload.sort_order)
    if payload.is_active is not None:
        updates.append("is_active = %s")
        params.append(payload.is_active)

    if not updates:
        raise HTTPException(status_code=400, detail="No fields supplied for update.")

    params.append(standard_id)
    with get_db_connection() as conn:
        with conn.transaction():
            with conn.cursor() as cur:
                cur.execute(
                    f"""
                    UPDATE public.research_standards
                    SET {', '.join(updates)}
                    WHERE id = %s
                    RETURNING *
                    """,
                    params,
                )
                row = cur.fetchone()
                if not row:
                    raise HTTPException(status_code=404, detail="Research standard not found.")

    return ResearchStandardOut(**row)


@router.delete("/{standard_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_research_standard(
    standard_id: UUID,
    _: AuthenticatedUser = Depends(require_coordinator),
) -> None:
    with get_db_connection() as conn:
        with conn.transaction():
            with conn.cursor() as cur:
                cur.execute(
                    "DELETE FROM public.research_standards WHERE id = %s",
                    (standard_id,),
                )
