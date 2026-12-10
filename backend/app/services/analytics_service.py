from uuid import UUID

from app.schemas.analytics import (
    AcfComplianceMetrics,
    GroupAnalyticsResponse,
    MilestoneMetrics,
    WeeklyTaskMetrics,
)


def compute_group_analytics(conn, group: dict, term: str | None = None) -> GroupAnalyticsResponse:
    group_id: UUID = group["id"]
    active_term = term or group["current_term"]

    with conn.cursor() as cur:
        cur.execute(
            """
            SELECT
                COUNT(*)::INT AS total,
                COUNT(*) FILTER (WHERE status = 'not_started')::INT AS not_started,
                COUNT(*) FILTER (WHERE status = 'in_progress')::INT AS in_progress,
                COUNT(*) FILTER (WHERE status = 'completed')::INT AS completed,
                COUNT(*) FILTER (WHERE status = 'delayed')::INT AS delayed,
                COALESCE(ROUND(AVG(progress_percent)::NUMERIC, 1), 0)::FLOAT AS avg_progress
            FROM public.gantt_milestones
            WHERE group_id = %s AND term = %s::public.curriculum_term
            """,
            (group_id, active_term),
        )
        m = cur.fetchone()

        cur.execute(
            """
            SELECT
                COUNT(*)::INT AS total,
                COUNT(*) FILTER (WHERE status = 'todo')::INT AS todo,
                COUNT(*) FILTER (WHERE status = 'in_progress')::INT AS in_progress,
                COUNT(*) FILTER (WHERE status = 'for_review')::INT AS for_review,
                COUNT(*) FILTER (WHERE status = 'done')::INT AS done
            FROM public.weekly_tasks
            WHERE group_id = %s AND term = %s::public.curriculum_term
            """,
            (group_id, active_term),
        )
        t = cur.fetchone()

        cur.execute(
            """
            SELECT
                COUNT(*)::INT AS total_uploaded,
                COUNT(*) FILTER (WHERE verification_status = 'verified')::INT AS verified,
                COUNT(*) FILTER (WHERE verification_status = 'pending')::INT AS pending,
                COUNT(*) FILTER (WHERE verification_status = 'rejected')::INT AS rejected
            FROM public.acfs
            WHERE group_id = %s AND term = %s::public.curriculum_term
            """,
            (group_id, active_term),
        )
        a = cur.fetchone()

        cur.execute(
            """
            SELECT COUNT(*)::INT AS cnt
            FROM public.manuscript_versions
            WHERE group_id = %s AND term = %s::public.curriculum_term
            """,
            (group_id, active_term),
        )
        manuscript_count = cur.fetchone()["cnt"]

        cur.execute(
            """
            SELECT COUNT(*)::INT AS cnt
            FROM public.advisee_observations
            WHERE group_id = %s AND term = %s::public.curriculum_term
            """,
            (group_id, active_term),
        )
        obs_count = cur.fetchone()["cnt"]

    task_rate = round((t["done"] / t["total"]) * 100.0, 1) if t["total"] > 0 else 0.0
    acf_rate = (
        round((a["verified"] / a["total_uploaded"]) * 100.0, 1)
        if a["total_uploaded"] > 0
        else 0.0
    )

    return GroupAnalyticsResponse(
        group_id=group_id,
        group_code=group["group_code"],
        title=group["title"],
        program=group["program"],
        current_term=group["current_term"],
        term_status=group["term_status"],
        milestones=MilestoneMetrics(
            total=m["total"],
            not_started=m["not_started"],
            in_progress=m["in_progress"],
            completed=m["completed"],
            delayed=m["delayed"],
            average_progress_percent=m["avg_progress"],
        ),
        weekly_tasks=WeeklyTaskMetrics(
            total=t["total"],
            todo=t["todo"],
            in_progress=t["in_progress"],
            for_review=t["for_review"],
            done=t["done"],
            completion_rate_percent=task_rate,
        ),
        acfs=AcfComplianceMetrics(
            total_uploaded=a["total_uploaded"],
            verified=a["verified"],
            pending=a["pending"],
            rejected=a["rejected"],
            verification_rate_percent=acf_rate,
        ),
        manuscript_versions_count=manuscript_count,
        observations_count=obs_count,
    )
