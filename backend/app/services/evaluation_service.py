from datetime import datetime, timezone

from fastapi import HTTPException, status

from app.schemas.evaluations import (
    EvaluationAnalyzeRequest,
    EvaluationAnalyzeResponse,
    RetrievedStandardUsed,
    StandardEvaluationFinding,
)


def fetch_matching_research_standards(
    conn,
    *,
    program: str,
    chapter: str,
    section_type: str,
    term: str | None = None,
) -> list[dict]:
    """
    Executes a deterministic SQL query against public.research_standards.
    NO pgvector, NO embeddings, NO Sentence-BERT.
    """
    with conn.cursor() as cur:
        if term:
            cur.execute(
                """
                SELECT id, program, term, chapter, section_type, criterion,
                       description, rubric_weight, is_mandatory, sort_order
                FROM public.research_standards
                WHERE is_active = TRUE
                  AND program IN (%s, 'ALL')
                  AND LOWER(TRIM(chapter)) = LOWER(TRIM(%s))
                  AND LOWER(TRIM(section_type)) = LOWER(TRIM(%s))
                  AND (term IS NULL OR term = %s::public.curriculum_term)
                ORDER BY sort_order ASC, created_at ASC
                """,
                (program, chapter, section_type, term),
            )
        else:
            cur.execute(
                """
                SELECT id, program, term, chapter, section_type, criterion,
                       description, rubric_weight, is_mandatory, sort_order
                FROM public.research_standards
                WHERE is_active = TRUE
                  AND program IN (%s, 'ALL')
                  AND LOWER(TRIM(chapter)) = LOWER(TRIM(%s))
                  AND LOWER(TRIM(section_type)) = LOWER(TRIM(%s))
                ORDER BY sort_order ASC, created_at ASC
                """,
                (program, chapter, section_type),
            )
        return cur.fetchall()


def _resolve_excerpt_text(conn, payload: EvaluationAnalyzeRequest) -> str:
    if payload.excerpt_text and len(payload.excerpt_text.strip()) >= 10:
        return payload.excerpt_text.strip()

    if payload.manuscript_version_id:
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT extracted_text
                FROM public.manuscript_versions
                WHERE id = %s AND group_id = %s
                LIMIT 1
                """,
                (payload.manuscript_version_id, payload.group_id),
            )
            row = cur.fetchone()
            if not row:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail="Referenced manuscript version not found for this group.",
                )
            extracted = (row.get("extracted_text") or "").strip()
            if len(extracted) < 10:
                raise HTTPException(
                    status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                    detail=(
                        "Referenced manuscript version has no extracted text "
                        "(it may be an image-only scan). Paste an excerpt or upload a text-based PDF/DOCX."
                    ),
                )
            return extracted

    raise HTTPException(
        status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
        detail="No manuscript excerpt text available for evaluation.",
    )


def assemble_qwen_prompt_context(
    *,
    program: str,
    chapter: str,
    section_type: str,
    excerpt_text: str,
    standards: list[dict],
) -> str:
    """
    Deterministically assembles the grounded prompt context using rows retrieved
    directly from public.research_standards via SQL.
    """
    rubric_lines = "\n".join(
        f"{idx + 1}. [{std['program']} | wt={std['rubric_weight']}] {std['criterion']}: {std['description']}"
        for idx, std in enumerate(standards)
    ) or "(No active research_standards matched this chapter and section_type.)"

    clipped_excerpt = excerpt_text[:6000]
    return (
        "SYSTEM: You are Gabay's formative academic reviewer for BSCS/BSIT manuscripts. "
        "Evaluate the student excerpt strictly against the deterministic institutional rubric criteria below. "
        "Return JSON with keys: strengths, missing_elements, alignment_notes.\n\n"
        f"CONTEXT: Program={program} | Chapter={chapter} | Section={section_type}\n\n"
        f"RETRIEVED RESEARCH STANDARDS (SQL):\n{rubric_lines}\n\n"
        f"STUDENT EXCERPT:\n{clipped_excerpt}"
    )


def _mock_qwen_2_5_evaluate(
    payload: EvaluationAnalyzeRequest,
    excerpt_text: str,
    standards: list[dict],
    assembled_prompt: str,
) -> tuple[
    list[str],
    list[str],
    list[str],
    list[StandardEvaluationFinding],
    str,
]:
    """
    Placeholder formative feedback generator until Qwen 2.5 is integrated.

    # TODO: Plug in Qwen 2.5 Serverless Inference
    # Replace this mock implementation with an async HTTP call to your hosted
    # Qwen 2.5 endpoint passing `assembled_prompt` and parsing structured JSON:
    # { "strengths": [...], "missing_elements": [...], "alignment_notes": [...], "findings": [...] }
    """
    _ = assembled_prompt  # Ready to be forwarded to Qwen 2.5 inference endpoint
    words = [w for w in excerpt_text.split() if w.strip()]
    word_count = len(words)

    strengths: list[str] = []
    missing_elements: list[str] = []
    alignment_notes: list[str] = []
    findings: list[StandardEvaluationFinding] = []

    for idx, std in enumerate(standards):
        passes_mock = word_count >= 35 and idx % 2 == 0
        status_label = "mock_pass" if passes_mock else "mock_needs_review"

        if passes_mock:
            strengths.append(
                f"{std['criterion']}: Draft ({word_count} words) addresses this {std['program']} criterion structurally."
            )
            alignment_notes.append(
                f"Aligned with {payload.chapter} / {payload.section_type} ({std['criterion']}, weight {float(std['rubric_weight']):.1f})."
            )
            feedback = (
                f"[Mock Qwen 2.5] Excerpt ({word_count} words) aligns structurally with "
                f"'{std['criterion']}'. Live semantic scoring will activate once Qwen 2.5 is connected."
            )
            suggested_action = (
                "Keep wording concise and preserve citation consistency with Chapter 2."
            )
        else:
            missing_elements.append(
                f"{std['criterion']}: Verify explicit evidence covering — {std['description']}"
            )
            alignment_notes.append(
                f"Needs closer alignment with '{std['criterion']}' before submitting for adviser endorsement."
            )
            feedback = (
                f"[Mock Qwen 2.5] Placeholder check flagged '{std['criterion']}' for closer review "
                f"against the rubric requirement: {std['description']}"
            )
            suggested_action = (
                f"Explicitly strengthen '{std['criterion']}' inside your {payload.section_type} draft."
            )

        findings.append(
            StandardEvaluationFinding(
                standard_id=std["id"],
                program_scope=std["program"],
                chapter=std["chapter"],
                section_type=std["section_type"],
                criterion=std["criterion"],
                standard_description=std["description"],
                rubric_weight=float(std["rubric_weight"]),
                is_mandatory=bool(std["is_mandatory"]),
                status=status_label,
                feedback=feedback,
                suggested_action=suggested_action,
            )
        )

    if not standards:
        missing_elements.append(
            f"No active research_standards rows found for {payload.program} / {payload.chapter} / {payload.section_type}."
        )
        alignment_notes.append(
            "Ask your Program Coordinator to add matching chapter and section_type guidelines in Research Standards."
        )
        summary = (
            f"Deterministic SQL lookup returned 0 active research_standards rows for "
            f"program={payload.program}, chapter='{payload.chapter}', section_type='{payload.section_type}'."
        )
    else:
        if not strengths:
            strengths.append(
                f"Submitted {word_count}-word excerpt for {payload.chapter} ({payload.section_type}) is ready for rubric review."
            )
        summary = (
            f"Retrieved {len(standards)} active research_standards row(s) via deterministic SQL for "
            f"{payload.program} / {payload.chapter} / {payload.section_type}. "
            "Prompt context assembled; returned mocked Qwen 2.5 formative feedback."
        )

    return strengths, missing_elements, alignment_notes, findings, summary


def analyze_excerpt_with_mock_qwen(
    conn,
    payload: EvaluationAnalyzeRequest,
) -> EvaluationAnalyzeResponse:
    excerpt_text = _resolve_excerpt_text(conn, payload)
    standards = fetch_matching_research_standards(
        conn,
        program=payload.program,
        chapter=payload.chapter,
        section_type=payload.section_type,
        term=payload.term,
    )
    assembled_prompt = assemble_qwen_prompt_context(
        program=payload.program,
        chapter=payload.chapter,
        section_type=payload.section_type,
        excerpt_text=excerpt_text,
        standards=standards,
    )

    strengths, missing_elements, alignment_notes, findings, summary = (
        _mock_qwen_2_5_evaluate(payload, excerpt_text, standards, assembled_prompt)
    )
    word_count = len([w for w in excerpt_text.split() if w.strip()])

    retrieved_used = [
        RetrievedStandardUsed(
            standard_id=std["id"],
            program_scope=std["program"],
            chapter=std["chapter"],
            section_type=std["section_type"],
            criterion=std["criterion"],
            description=std["description"],
            rubric_weight=float(std["rubric_weight"]),
            is_mandatory=bool(std["is_mandatory"]),
        )
        for std in standards
    ]

    return EvaluationAnalyzeResponse(
        model="qwen-2.5-mock",
        is_mock=True,
        retrieval_mode="deterministic_sql",
        group_id=payload.group_id,
        manuscript_version_id=payload.manuscript_version_id,
        program=payload.program,
        term=payload.term,
        chapter=payload.chapter,
        section_type=payload.section_type,
        excerpt_word_count=word_count,
        matched_standards_count=len(standards),
        strengths=strengths,
        missing_elements=missing_elements,
        alignment_notes=alignment_notes,
        retrieved_standards_used=retrieved_used,
        findings=findings,
        assembled_prompt_preview=assembled_prompt,
        summary=summary,
        analyzed_at=datetime.now(timezone.utc),
    )
