import hashlib
import re
from pathlib import Path

from fastapi import HTTPException, UploadFile, status

from app.core.config import get_settings
from app.core.supabase_client import get_supabase_admin

MANUSCRIPT_ALLOWED_MIME = {
    "application/pdf",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "application/msword",
}
ACF_ALLOWED_MIME = {
    "application/pdf",
    "image/jpeg",
    "image/png",
    "image/webp",
}

MANUSCRIPT_MAX_BYTES = 25 * 1024 * 1024  # 25 MB
ACF_MAX_BYTES = 10 * 1024 * 1024  # 10 MB


def sanitize_filename(filename: str) -> str:
    base = Path(filename or "document").name
    cleaned = re.sub(r"[^A-Za-z0-9._-]+", "_", base).strip("_")
    return cleaned or "document"


async def read_validated_upload(
    *,
    upload: UploadFile,
    allowed_mime_types: set[str],
    max_bytes: int,
) -> tuple[bytes, int, str, str]:
    content_type = upload.content_type or "application/octet-stream"
    if content_type not in allowed_mime_types:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unsupported file type '{content_type}'. Allowed: {sorted(allowed_mime_types)}",
        )

    data = await upload.read()
    size = len(data)
    if size == 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded file is empty.",
        )
    if size > max_bytes:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail=f"File exceeds maximum allowed size of {max_bytes // (1024 * 1024)} MB.",
        )

    checksum = hashlib.sha256(data).hexdigest()
    return data, size, checksum, content_type


def upload_bytes_to_bucket(
    *,
    bucket: str,
    storage_path: str,
    data: bytes,
    content_type: str,
) -> None:
    supabase = get_supabase_admin()
    supabase.storage.from_(bucket).upload(
        path=storage_path,
        file=data,
        file_options={"content-type": content_type, "upsert": "false"},
    )


async def upload_file_to_bucket(
    *,
    bucket: str,
    storage_path: str,
    upload: UploadFile,
    allowed_mime_types: set[str],
    max_bytes: int,
) -> tuple[int, str, str]:
    data, size, checksum, content_type = await read_validated_upload(
        upload=upload,
        allowed_mime_types=allowed_mime_types,
        max_bytes=max_bytes,
    )
    upload_bytes_to_bucket(
        bucket=bucket,
        storage_path=storage_path,
        data=data,
        content_type=content_type,
    )
    return size, checksum, content_type


def create_signed_download_url(bucket: str, storage_path: str) -> tuple[str, int]:
    settings = get_settings()
    ttl = settings.storage_signed_url_ttl
    supabase = get_supabase_admin()
    res = supabase.storage.from_(bucket).create_signed_url(storage_path, ttl)
    signed_url = res.get("signedURL") or res.get("signedUrl")
    if not signed_url:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Failed to generate signed download URL from Supabase Storage.",
        )
    return signed_url, ttl
