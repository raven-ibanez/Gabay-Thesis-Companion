from fastapi import APIRouter

from app.core.config import get_settings
from app.core.supabase_client import get_db_connection

router = APIRouter(prefix="/api", tags=["Health"])


@router.get("/health")
def health_check() -> dict:
    settings = get_settings()
    db_status = "unconfigured"
    if settings.database_url:
        try:
            with get_db_connection() as conn:
                with conn.cursor() as cur:
                    cur.execute("SELECT 1")
                    cur.fetchone()
            db_status = "connected"
        except Exception as exc:
            db_status = f"error: {type(exc).__name__}"

    return {
        "status": "ok",
        "service": settings.app_name,
        "environment": settings.app_env,
        "database": db_status,
        "ai_evaluation_mode": "qwen-2.5-mock",
    }
