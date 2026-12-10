from uuid import UUID

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile, status

from app.core.rbac import (
    assert_assigned_adviser_or_coordinator,
    assert_group_access,
    assert_group_student_or_coordinator,
    ensure_group_not_archived,
)
from app.core.security import AuthenticatedUser, get_current_user
from app.core.supabase_client import get_db_connection
from app.domain.fsm import CurriculumTerm
from app.schemas.manuscripts import (
    AdviserFeedbackCreate,
    AdviserFeedbackOut,
    AdviserFeedbackUpdate,
    ManuscriptExtractedTextResponse,
    ManuscriptStatusUpdate,
    ManuscriptVersionOut,
    SignedDownloadResponse,
)
from app.services.document_extractor import extract_manuscript_text
from app.services.storage_service import (
    MANUSCRIPT_ALLOWED_MIME,
    MANUSCRIPT_MAX_BYTES,
    create_signed_download_url,
    read_validated_upload,
    sanitize_filename,
    upload_bytes_to_bucket,
)

router = APIRouter(prefix="/api", tags=["Manuscripts & Feedback"])


def _row_to_manuscript_out(row: dict, extraction_warning: str | None = None) -> ManuscriptVersionOut:
    extracted = (row.get("extracted_text") or "").strip()
    word_count = len([w for w in extracted.split() if w]) if extracted else 0
    return ManuscriptVersionOut(
        id=row["id"],
        group_id=row["group_id"],
        term=row["term"],
        version_number=row["version_number"],
        chapter_scope=row["chapter_scope"],
        file_name=row["file_name"],
        storage_path=row["storage_path"],
        mime_type=row["mime_type"],
        file_size_bytes=row["file_size_bytes"],
        checksum_sha256=row.get("checksum_sha256"),
        has_extracted_text=word_count > 0,
        extracted_word_count=word_count,
        extraction_warning=extraction_warning,
        submission_notes=row.get("submission_notes"),
        status=row["status"],
        uploaded_by=row["uploaded_by"],
        uploaded_by_name=row.get("uploaded_by_name"),
        feedback_count=row.get("feedback_count", 0),
        created_at=row["created_at"],
    )


@router.get("/groups/{group_id}/manuscripts", response_model=list[ManuscriptVersionOut])
def list_manuscripts(
    group_id: UUID,
    term: CurriculumTerm | None = Query(default=None),
    user: AuthenticatedUser = Depends(get_current_user),
) -> list[ManuscriptVersionOut]:
    conditions = ["mv.group_id = %s"]
    params: list = [group_id]
    if term:
        conditions.append("mv.term = %s::public.curriculum_term")
        params.append(term)

    with get_db_connection() as conn:
        assert_group_access(conn, group_id, user, allow_archived_read=True)
        with conn.cursor() as cur:
            cur.execute(
                f"""
                SELECT mv.*,
                       u.full_name AS uploaded_by_name,
                       (
                           SELECT COUNT(*)::INT
                           FROM public.adviser_feedback af
                           WHERE af.manuscript_version_id = mv.id
                       ) AS feedback_count
                FROM public.manuscript_versions mv
                LEFT JOIN public.users u ON u.id = mv.uploaded_by
                WHERE {' AND '.join(conditions)}
                ORDER BY mv.term ASC, mv.version_number DESC
                """,
                params,
            )
            rows = cur.fetchall()

    return [_row_to_manuscript_out(r) for r in rows]


@router.post(
    "/groups/{group_id}/manuscripts",
    response_model=ManuscriptVersionOut,
    status_code=status.HTTP_201_CREATED,
)
async def upload_manuscript_version(
    group_id: UUID,
    chapter_scope: str = Form(..., min_length=2, max_length=120),
    submission_notes: str | None = Form(default=None, max_length=2000),
    file: UploadFile = File(...),
    user: AuthenticatedUser = Depends(get_current_user),
) -> ManuscriptVersionOut:
    """
    Uploads .docx or text-based .pdf to Supabase Storage ('manuscripts' bucket),
    auto-increments version_number per (group_id, term), and extracts text via
    python-docx / PyMuPDF (fitz) for AI evaluation readiness.
    """
    with get_db_connection() as conn:
        group = assert_group_student_or_coordinator(conn, group_id, user)
        ensure_group_not_archived(group)
        active_term = group["current_term"]

        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT COALESCE(MAX(version_number), 0) + 1 AS next_version
                FROM public.manuscript_versions
                WHERE group_id = %s AND term = %s::public.curriculum_term
                """,
                (group_id, active_term),
            )
            next_version = cur.fetchone()["next_version"]

        clean_name = sanitize_filename(file.filename or "manuscript.pdf")
        storage_path = f"{group_id}/{active_term}/v{next_version}_{clean_name}"

        raw_bytes, size, checksum, mime_type = await read_validated_upload(
            upload=file,
            allowed_mime_types=MANUSCRIPT_ALLOWED_MIME,
            max_bytes=MANUSCRIPT_MAX_BYTES,
        )

        extracted_doc = extract_manuscript_text(raw_bytes, mime_type, clean_name)

        upload_bytes_to_bucket(
            bucket="manuscripts",
            storage_path=storage_path,
            data=raw_bytes,
            content_type=mime_type,
        )

        with conn.transaction():
            with conn.cursor() as cur:
                cur.execute(
                    """
                    INSERT INTO public.manuscript_versions (
                        group_id, term, version_number, chapter_scope, file_name,
                        storage_path, mime_type, file_size_bytes, checksum_sha256,
                        extracted_text, submission_notes, status, uploaded_by
                    )
                    VALUES (
                        %s, %s::public.curriculum_term, %s, %s, %s,
                        %s, %s, %s, %s,
                        %s, %s, 'submitted', %s
                    )
                    RETURNING *
                    """,
                    (
                        group_id,
                        active_term,
                        next_version,
                        chapter_scope.strip(),
                        clean_name,
                        storage_path,
                        mime_type,
                        size,
                        checksum,
                        extracted_doc.full_text or None,
                        submission_notes,
                        user.id,
                    ),
                )
                row = cur.fetchone()
                row["uploaded_by_name"] = user.full_name
                row["feedback_count"] = 0

    return _row_to_manuscript_out(row, extraction_warning=extracted_doc.warning)


@router.get(
    "/groups/{group_id}/manuscripts/{version_id}/extracted-text",
    response_model=ManuscriptExtractedTextResponse,
)
def get_manuscript_extracted_text(
    group_id: UUID,
    version_id: UUID,
    user: AuthenticatedUser = Depends(get_current_user),
) -> ManuscriptExtractedTextResponse:
    with get_db_connection() as conn:
        assert_group_access(conn, group_id, user, allow_archived_read=True)
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT id, version_number, file_name, chapter_scope, extracted_text
                FROM public.manuscript_versions
                WHERE id = %s AND group_id = %s
                """,
                (version_id, group_id),
            )
            row = cur.fetchone()
            if not row:
                raise HTTPException(status_code=404, detail="Manuscript version not found.")

    text = row.get("extracted_text") or ""
    return ManuscriptExtractedTextResponse(
        version_id=row["id"],
        version_number=row["version_number"],
        file_name=row["file_name"],
        chapter_scope=row["chapter_scope"],
        extracted_text=text,
        word_count=len([w for w in text.split() if w]),
    )


@router.get(
    "/groups/{group_id}/manuscripts/{version_id}/download-url",
    response_model=SignedDownloadResponse,
)
def get_manuscript_download_url(
    group_id: UUID,
    version_id: UUID,
    user: AuthenticatedUser = Depends(get_current_user),
) -> SignedDownloadResponse:
    with get_db_connection() as conn:
        assert_group_access(conn, group_id, user, allow_archived_read=True)
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT file_name, storage_path
                FROM public.manuscript_versions
                WHERE id = %s AND group_id = %s
                """,
                (version_id, group_id),
            )
            row = cur.fetchone()
            if not row:
                raise HTTPException(status_code=404, detail="Manuscript version not found.")

    signed_url, ttl = create_signed_download_url("manuscripts", row["storage_path"])
    return SignedDownloadResponse(url=signed_url, expires_in=ttl, file_name=row["file_name"])


@router.patch(
    "/groups/{group_id}/manuscripts/{version_id}/status",
    response_model=ManuscriptVersionOut,
)
def update_manuscript_status(
    group_id: UUID,
    version_id: UUID,
    payload: ManuscriptStatusUpdate,
    user: AuthenticatedUser = Depends(get_current_user),
) -> ManuscriptVersionOut:
    with get_db_connection() as conn:
        group = assert_assigned_adviser_or_coordinator(conn, group_id, user)
        ensure_group_not_archived(group)

        with conn.transaction():
            with conn.cursor() as cur:
                cur.execute(
                    """
                    UPDATE public.manuscript_versions
                    SET status = %s::public.manuscript_status
                    WHERE id = %s AND group_id = %s
                    RETURNING id
                    """,
                    (payload.status, version_id, group_id),
                )
                if not cur.fetchone():
                    raise HTTPException(status_code=404, detail="Manuscript version not found.")

                cur.execute(
                    """
                    SELECT mv.*, u.full_name AS uploaded_by_name,
                           (SELECT COUNT(*)::INT FROM public.adviser_feedback af WHERE af.manuscript_version_id = mv.id) AS feedback_count
                    FROM public.manuscript_versions mv
                    LEFT JOIN public.users u ON u.id = mv.uploaded_by
                    WHERE mv.id = %s
                    """,
                    (version_id,),
                )
                row = cur.fetchone()

    return _row_to_manuscript_out(row)


@router.get(
    "/groups/{group_id}/manuscripts/{version_id}/feedback",
    response_model=list[AdviserFeedbackOut],
)
def list_manuscript_feedback(
    group_id: UUID,
    version_id: UUID,
    user: AuthenticatedUser = Depends(get_current_user),
) -> list[AdviserFeedbackOut]:
    with get_db_connection() as conn:
        assert_group_access(conn, group_id, user, allow_archived_read=True)
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT af.*, u.full_name AS adviser_name
                FROM public.adviser_feedback af
                LEFT JOIN public.users u ON u.id = af.adviser_id
                WHERE af.group_id = %s AND af.manuscript_version_id = %s
                ORDER BY af.created_at DESC
                """,
                (group_id, version_id),
            )
            rows = cur.fetchall()
    return [AdviserFeedbackOut(**r) for r in rows]


@router.post(
    "/groups/{group_id}/manuscripts/{version_id}/feedback",
    response_model=AdviserFeedbackOut,
    status_code=status.HTTP_201_CREATED,
)
def create_manuscript_feedback(
    group_id: UUID,
    version_id: UUID,
    payload: AdviserFeedbackCreate,
    user: AuthenticatedUser = Depends(get_current_user),
) -> AdviserFeedbackOut:
    with get_db_connection() as conn:
        group = assert_assigned_adviser_or_coordinator(conn, group_id, user)
        ensure_group_not_archived(group)

        with conn.transaction():
            with conn.cursor() as cur:
                cur.execute(
                    "SELECT id FROM public.manuscript_versions WHERE id = %s AND group_id = %s",
                    (version_id, group_id),
                )
                if not cur.fetchone():
                    raise HTTPException(status_code=404, detail="Manuscript version not found.")

                cur.execute(
                    """
                    INSERT INTO public.adviser_feedback (
                        manuscript_version_id, group_id, adviser_id,
                        chapter, section_type, decision, comments
                    )
                    VALUES (%s, %s, %s, %s, %s, %s::public.feedback_decision, %s)
                    RETURNING *
                    """,
                    (
                        version_id,
                        group_id,
                        user.id,
                        payload.chapter,
                        payload.section_type,
                        payload.decision,
                        payload.comments.strip(),
                    ),
                )
                row = cur.fetchone()
                row["adviser_name"] = user.full_name

                if payload.decision in ("minor_revision", "major_revision"):
                    cur.execute(
                        "UPDATE public.manuscript_versions SET status = 'revision_required' WHERE id = %s",
                        (version_id,),
                    )
                elif payload.decision == "approved":
                    cur.execute(
                        "UPDATE public.manuscript_versions SET status = 'approved' WHERE id = %s",
                        (version_id,),
                    )

    return AdviserFeedbackOut(**row)


@router.patch("/feedback/{feedback_id}", response_model=AdviserFeedbackOut)
def update_feedback(
    feedback_id: UUID,
    payload: AdviserFeedbackUpdate,
    user: AuthenticatedUser = Depends(get_current_user),
) -> AdviserFeedbackOut:
    with get_db_connection() as conn:
        with conn.cursor() as cur:
            cur.execute(
                "SELECT group_id FROM public.adviser_feedback WHERE id = %s",
                (feedback_id,),
            )
            existing = cur.fetchone()
            if not existing:
                raise HTTPException(status_code=404, detail="Feedback entry not found.")

        group = assert_assigned_adviser_or_coordinator(conn, existing["group_id"], user)
        ensure_group_not_archived(group)

        updates: list[str] = []
        params: list = []
        if payload.chapter is not None:
            updates.append("chapter = %s")
            params.append(payload.chapter)
        if payload.section_type is not None:
            updates.append("section_type = %s")
            params.append(payload.section_type)
        if payload.decision is not None:
            updates.append("decision = %s::public.feedback_decision")
            params.append(payload.decision)
        if payload.comments is not None:
            updates.append("comments = %s")
            params.append(payload.comments.strip())
        if payload.is_resolved is not None:
            updates.append("is_resolved = %s")
            params.append(payload.is_resolved)
            updates.append(
                "resolved_at = NOW()" if payload.is_resolved else "resolved_at = NULL"
            )

        if not updates:
            raise HTTPException(status_code=400, detail="No fields supplied for update.")

        params.append(feedback_id)
        with conn.transaction():
            with conn.cursor() as cur:
                cur.execute(
                    f"UPDATE public.adviser_feedback SET {', '.join(updates)} WHERE id = %s",
                    params,
                )
                cur.execute(
                    """
                    SELECT af.*, u.full_name AS adviser_name
                    FROM public.adviser_feedback af
                    LEFT JOIN public.users u ON u.id = af.adviser_id
                    WHERE af.id = %s
                    """,
                    (feedback_id,),
                )
                row = cur.fetchone()

    return AdviserFeedbackOut(**row)
