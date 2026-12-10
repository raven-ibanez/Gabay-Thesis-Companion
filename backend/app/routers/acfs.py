from datetime import date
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
from app.schemas.acfs import AcfOut, AcfVerifyRequest
from app.schemas.manuscripts import SignedDownloadResponse
from app.services.storage_service import (
    ACF_ALLOWED_MIME,
    ACF_MAX_BYTES,
    create_signed_download_url,
    sanitize_filename,
    upload_file_to_bucket,
)

router = APIRouter(
    prefix="/api/groups/{group_id}/acfs",
    tags=["Adviser Consultation Forms (ACFs)"],
)


@router.get("", response_model=list[AcfOut])
def list_acfs(
    group_id: UUID,
    term: CurriculumTerm | None = Query(default=None),
    user: AuthenticatedUser = Depends(get_current_user),
) -> list[AcfOut]:
    conditions = ["a.group_id = %s"]
    params: list = [group_id]
    if term:
        conditions.append("a.term = %s::public.curriculum_term")
        params.append(term)

    with get_db_connection() as conn:
        assert_group_access(conn, group_id, user, allow_archived_read=True)
        with conn.cursor() as cur:
            cur.execute(
                f"""
                SELECT a.*,
                       up.full_name AS uploaded_by_name,
                       ver.full_name AS verified_by_name
                FROM public.acfs a
                LEFT JOIN public.users up ON up.id = a.uploaded_by
                LEFT JOIN public.users ver ON ver.id = a.verified_by
                WHERE {' AND '.join(conditions)}
                ORDER BY a.term ASC, a.consultation_number DESC
                """,
                params,
            )
            rows = cur.fetchall()

    return [AcfOut(**r) for r in rows]


@router.post("", response_model=AcfOut, status_code=status.HTTP_201_CREATED)
async def upload_acf(
    group_id: UUID,
    consultation_date: date = Form(...),
    topic_summary: str = Form(..., min_length=3, max_length=2000),
    file: UploadFile = File(...),
    user: AuthenticatedUser = Depends(get_current_user),
) -> AcfOut:
    with get_db_connection() as conn:
        group = assert_group_student_or_coordinator(conn, group_id, user)
        ensure_group_not_archived(group)
        active_term = group["current_term"]

        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT COALESCE(MAX(consultation_number), 0) + 1 AS next_num
                FROM public.acfs
                WHERE group_id = %s AND term = %s::public.curriculum_term
                """,
                (group_id, active_term),
            )
            next_num = cur.fetchone()["next_num"]

        clean_name = sanitize_filename(file.filename or "signed_acf.pdf")
        storage_path = f"{group_id}/{active_term}/acf_{next_num}_{clean_name}"

        size, _, mime_type = await upload_file_to_bucket(
            bucket="acfs",
            storage_path=storage_path,
            upload=file,
            allowed_mime_types=ACF_ALLOWED_MIME,
            max_bytes=ACF_MAX_BYTES,
        )

        with conn.transaction():
            with conn.cursor() as cur:
                cur.execute(
                    """
                    INSERT INTO public.acfs (
                        group_id, term, consultation_number, consultation_date,
                        topic_summary, file_name, storage_path, mime_type,
                        file_size_bytes, uploaded_by, verification_status
                    )
                    VALUES (
                        %s, %s::public.curriculum_term, %s, %s,
                        %s, %s, %s, %s,
                        %s, %s, 'pending'
                    )
                    RETURNING *
                    """,
                    (
                        group_id,
                        active_term,
                        next_num,
                        consultation_date,
                        topic_summary.strip(),
                        clean_name,
                        storage_path,
                        mime_type,
                        size,
                        user.id,
                    ),
                )
                row = cur.fetchone()
                row["uploaded_by_name"] = user.full_name
                row["verified_by_name"] = None

    return AcfOut(**row)


@router.get("/{acf_id}/download-url", response_model=SignedDownloadResponse)
def get_acf_download_url(
    group_id: UUID,
    acf_id: UUID,
    user: AuthenticatedUser = Depends(get_current_user),
) -> SignedDownloadResponse:
    with get_db_connection() as conn:
        assert_group_access(conn, group_id, user, allow_archived_read=True)
        with conn.cursor() as cur:
            cur.execute(
                "SELECT file_name, storage_path FROM public.acfs WHERE id = %s AND group_id = %s",
                (acf_id, group_id),
            )
            row = cur.fetchone()
            if not row:
                raise HTTPException(status_code=404, detail="ACF record not found.")

    signed_url, ttl = create_signed_download_url("acfs", row["storage_path"])
    return SignedDownloadResponse(url=signed_url, expires_in=ttl, file_name=row["file_name"])


@router.post("/{acf_id}/verify", response_model=AcfOut)
def verify_acf(
    group_id: UUID,
    acf_id: UUID,
    payload: AcfVerifyRequest,
    user: AuthenticatedUser = Depends(get_current_user),
) -> AcfOut:
    with get_db_connection() as conn:
        group = assert_assigned_adviser_or_coordinator(conn, group_id, user)
        ensure_group_not_archived(group)

        with conn.transaction():
            with conn.cursor() as cur:
                cur.execute(
                    """
                    UPDATE public.acfs
                    SET verification_status = %s::public.acf_verification_status,
                        verified_by = %s,
                        verified_at = NOW(),
                        verification_remarks = %s
                    WHERE id = %s AND group_id = %s
                    RETURNING id
                    """,
                    (
                        payload.verification_status,
                        user.id,
                        payload.verification_remarks,
                        acf_id,
                        group_id,
                    ),
                )
                if not cur.fetchone():
                    raise HTTPException(status_code=404, detail="ACF record not found.")

                cur.execute(
                    """
                    SELECT a.*,
                           up.full_name AS uploaded_by_name,
                           ver.full_name AS verified_by_name
                    FROM public.acfs a
                    LEFT JOIN public.users up ON up.id = a.uploaded_by
                    LEFT JOIN public.users ver ON ver.id = a.verified_by
                    WHERE a.id = %s
                    """,
                    (acf_id,),
                )
                row = cur.fetchone()

    return AcfOut(**row)
