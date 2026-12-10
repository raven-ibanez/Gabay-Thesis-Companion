import csv
import io
from collections import Counter
from uuid import UUID

from fastapi import APIRouter, Depends, Query
from fastapi.responses import StreamingResponse

from app.core.rbac import assert_group_access, require_adviser_or_coordinator
from app.core.security import AuthenticatedUser, get_current_user
from app.core.supabase_client import get_db_connection
from app.domain.fsm import CurriculumTerm, ProgramType, TermStatus
from app.schemas.analytics import GroupAnalyticsResponse, OverviewAnalyticsResponse
from app.services.analytics_service import compute_group_analytics

router = APIRouter(prefix="/api", tags=["Analytics & Reporting"])


@router.get("/groups/{group_id}/analytics", response_model=GroupAnalyticsResponse)
def get_group_analytics(
    group_id: UUID,
    term: CurriculumTerm | None = Query(default=None),
    user: AuthenticatedUser = Depends(get_current_user),
) -> GroupAnalyticsResponse:
    with get_db_connection() as conn:
        group = assert_group_access(conn, group_id, user, allow_archived_read=True)
        return compute_group_analytics(conn, group, term=term)


def _fetch_scoped_groups(
    conn,
    user: AuthenticatedUser,
    *,
    program: ProgramType | None = None,
    academic_year: str | None = None,
    current_term: CurriculumTerm | None = None,
    term_status: TermStatus | None = None,
) -> list[dict]:
    conditions = ["TRUE"]
    params: list = []

    if user.role == "adviser":
        conditions.append("adviser_id = %s")
        params.append(user.id)
    if program:
        conditions.append("program = %s::public.program_type")
        params.append(program)
    if academic_year:
        conditions.append("academic_year = %s")
        params.append(academic_year)
    if current_term:
        conditions.append("current_term = %s::public.curriculum_term")
        params.append(current_term)
    if term_status:
        conditions.append("term_status = %s::public.term_status_type")
        params.append(term_status)

    with conn.cursor() as cur:
        cur.execute(
            f"""
            SELECT * FROM public.groups
            WHERE {' AND '.join(conditions)}
            ORDER BY program ASC, group_code ASC
            """,
            params,
        )
        return cur.fetchall()


@router.get("/analytics/overview", response_model=OverviewAnalyticsResponse)
def get_analytics_overview(
    program: ProgramType | None = Query(default=None),
    academic_year: str | None = Query(default=None),
    current_term: CurriculumTerm | None = Query(default=None),
    term_status: TermStatus | None = Query(default=None),
    user: AuthenticatedUser = Depends(require_adviser_or_coordinator),
) -> OverviewAnalyticsResponse:
    with get_db_connection() as conn:
        groups = _fetch_scoped_groups(
            conn,
            user,
            program=program,
            academic_year=academic_year,
            current_term=current_term,
            term_status=term_status,
        )
        metrics = [compute_group_analytics(conn, g) for g in groups]

    by_program = dict(Counter(g["program"] for g in groups))
    by_term = dict(Counter(g["current_term"] for g in groups))
    by_status = dict(Counter(g["term_status"] for g in groups))

    return OverviewAnalyticsResponse(
        total_groups=len(groups),
        by_program=by_program,
        by_term=by_term,
        by_status=by_status,
        groups=metrics,
    )


@router.get("/analytics/reports/export")
def export_summary_report(
    program: ProgramType | None = Query(default=None),
    academic_year: str | None = Query(default=None),
    current_term: CurriculumTerm | None = Query(default=None),
    term_status: TermStatus | None = Query(default=None),
    user: AuthenticatedUser = Depends(require_adviser_or_coordinator),
) -> StreamingResponse:
    with get_db_connection() as conn:
        groups = _fetch_scoped_groups(
            conn,
            user,
            program=program,
            academic_year=academic_year,
            current_term=current_term,
            term_status=term_status,
        )
        metrics = [compute_group_analytics(conn, g) for g in groups]

    buffer = io.StringIO()
    writer = csv.writer(buffer)
    writer.writerow(
        [
            "group_code",
            "title",
            "program",
            "current_term",
            "term_status",
            "milestones_total",
            "milestones_completed",
            "milestones_delayed",
            "avg_milestone_progress_pct",
            "tasks_total",
            "tasks_done",
            "task_completion_pct",
            "acfs_uploaded",
            "acfs_verified",
            "acf_verification_pct",
            "manuscript_versions",
            "observations_logged",
        ]
    )
    for m in metrics:
        writer.writerow(
            [
                m.group_code,
                m.title,
                m.program,
                m.current_term,
                m.term_status,
                m.milestones.total,
                m.milestones.completed,
                m.milestones.delayed,
                m.milestones.average_progress_percent,
                m.weekly_tasks.total,
                m.weekly_tasks.done,
                m.weekly_tasks.completion_rate_percent,
                m.acfs.total_uploaded,
                m.acfs.verified,
                m.acfs.verification_rate_percent,
                m.manuscript_versions_count,
                m.observations_count,
            ]
        )

    buffer.seek(0)
    return StreamingResponse(
        iter([buffer.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": 'attachment; filename="gabay-progress-report.csv"'},
    )
