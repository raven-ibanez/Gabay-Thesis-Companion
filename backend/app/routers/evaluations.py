from fastapi import APIRouter, Depends

from app.core.rbac import assert_group_access
from app.core.security import AuthenticatedUser, get_current_user
from app.core.supabase_client import get_db_connection
from app.schemas.evaluations import EvaluationAnalyzeRequest, EvaluationAnalyzeResponse
from app.services.evaluation_service import analyze_excerpt_with_mock_qwen

router = APIRouter(prefix="/api/evaluations", tags=["Evaluations (Qwen 2.5 Placeholder)"])


@router.post("/analyze", response_model=EvaluationAnalyzeResponse)
def analyze_manuscript_excerpt(
    payload: EvaluationAnalyzeRequest,
    user: AuthenticatedUser = Depends(get_current_user),
) -> EvaluationAnalyzeResponse:
    """
    Executes a real deterministic SQL lookup against public.research_standards
    (filtered by program, chapter, section_type, and optional term) and returns
    mocked structured feedback until Qwen 2.5 inference is integrated.
    """
    with get_db_connection() as conn:
        assert_group_access(conn, payload.group_id, user, allow_archived_read=True)
        return analyze_excerpt_with_mock_qwen(conn, payload)
