"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  ClipboardCheck,
  FileText,
  NotebookPen,
  ShieldCheck,
  Users,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { StatusBadge } from "@/components/StatusBadge";
import { useAuth } from "@/hooks/useAuth";
import { api } from "@/lib/api";
import {
  PREVIEW_ADVISER_ACF_QUEUE,
  PREVIEW_GROUP_ANALYTICS_LIST,
  PREVIEW_GROUP_MANUSCRIPTS,
  PREVIEW_GROUPS_CATALOG,
} from "@/lib/preview-portal-data";
import { PREVIEW_OBSERVATIONS } from "@/lib/preview-data";
import {
  TERM_LABELS,
  type GroupAnalytics,
  type GroupDetail,
} from "@/lib/types";

export default function AdviserDashboardPage() {
  const { user, isPreviewMode } = useAuth();

  const defaultGroups = PREVIEW_GROUPS_CATALOG.filter(
    (g) => g.adviser_id === PREVIEW_GROUPS_CATALOG[0].adviser_id
  );
  const [groups, setGroups] = useState<GroupDetail[]>(defaultGroups);
  const [analytics, setAnalytics] = useState<GroupAnalytics[]>(
    PREVIEW_GROUP_ANALYTICS_LIST.filter((a) =>
      defaultGroups.some((g) => g.id === a.group_id)
    )
  );

  useEffect(() => {
    if (isPreviewMode) return;
    Promise.all([api.listGroups(), api.getOverviewAnalytics()])
      .then(([gs, ov]) => {
        if (gs.length > 0) setGroups(gs);
        if (ov.groups.length > 0) setAnalytics(ov.groups);
      })
      .catch(() => {});
  }, [isPreviewMode]);

  const pendingAcfs = PREVIEW_ADVISER_ACF_QUEUE.filter(
    (a) => a.verification_status === "pending"
  );
  const endorsedCount = groups.filter(
    (g) => g.term_status === "endorsed_for_defense"
  ).length;
  const totalDrafts = Object.values(PREVIEW_GROUP_MANUSCRIPTS).reduce(
    (sum, list) => sum + list.length,
    0
  );

  return (
    <AppShell breadcrumb="Dashboard" title="Dashboard">
      <div className="space-y-5">
        {/* ROW 1: 4 Compact KPI Cards (Direct from Figma adviser-dashboard) */}
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-card bg-[#E5E7EB]/60 p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-neutral-600">
                Assigned Groups
              </span>
              <Users className="h-4 w-4 text-[#0A0A0A]" />
            </div>
            <p className="mt-2 text-2xl font-bold text-[#0A0A0A]">
              {groups.length}
            </p>
            <p className="mt-0.5 text-[11px] text-neutral-500">
              {groups.filter((g) => g.program === "BSCS").length} BSCS ·{" "}
              {groups.filter((g) => g.program === "BSIT").length} BSIT
            </p>
          </div>

          <div className="rounded-card bg-[#E5E7EB]/60 p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-neutral-600">
                Pending ACF Scans
              </span>
              <ClipboardCheck className="h-4 w-4 text-gabay-status-pending" />
            </div>
            <p className="mt-2 text-2xl font-bold text-gabay-status-pending">
              {pendingAcfs.length}
            </p>
            <p className="mt-0.5 text-[11px] text-neutral-500">
              Awaiting digital verification
            </p>
          </div>

          <div className="rounded-card bg-[#E5E7EB]/60 p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-neutral-600">
                Manuscript Drafts
              </span>
              <FileText className="h-4 w-4 text-gabay-cobalt" />
            </div>
            <p className="mt-2 text-2xl font-bold text-[#0A0A0A]">
              {totalDrafts}
            </p>
            <p className="mt-0.5 text-[11px] text-neutral-500">
              Across assigned advisee groups
            </p>
          </div>

          <div className="rounded-card bg-[#E5E7EB]/60 p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-neutral-600">
                Endorsed for Defense
              </span>
              <ShieldCheck className="h-4 w-4 text-gabay-status-verified" />
            </div>
            <p className="mt-2 text-2xl font-bold text-gabay-status-verified">
              {endorsedCount}/{groups.length}
            </p>
            <p className="mt-0.5 text-[11px] text-neutral-500">
              Ready for coordinator clearance
            </p>
          </div>
        </section>

        {/* ROW 2: Wide Left Assigned Groups Gantt/Milestone Progress + Narrow Right Pending ACFs (Direct from Figma) */}
        <div className="grid gap-5 lg:grid-cols-12">
          <section className="gabay-card bg-[#E5E7EB]/45 p-6 lg:col-span-8">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-[#0A0A0A]">
                  Assigned Groups — Milestone &amp; Gantt Progress
                </h2>
                <p className="text-xs text-neutral-500">
                  Real-time FSM term status, Gantt completion, and weekly task progress
                </p>
              </div>
              <Link
                href="/adviser/advisees"
                className="inline-flex items-center gap-1 text-xs font-semibold text-gabay-link hover:underline"
              >
                Review All <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            <div className="mt-4 space-y-3">
              {analytics.map((item) => (
                <div
                  key={item.group_id}
                  className="rounded-xl border border-gabay-border bg-white p-4 shadow-card"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="rounded-full bg-gabay-black px-2.5 py-0.5 text-[10px] font-bold text-white">
                        {item.program}
                      </span>
                      <span className="text-sm font-bold text-[#0A0A0A]">
                        {item.group_code}
                      </span>
                      <span className="text-xs text-neutral-500">
                        · {TERM_LABELS[item.current_term]}
                      </span>
                    </div>
                    <StatusBadge status={item.term_status} />
                  </div>

                  <p className="mt-1.5 truncate text-xs text-neutral-600">
                    {item.title}
                  </p>

                  <div className="mt-3 grid gap-3 sm:grid-cols-3">
                    <div>
                      <div className="flex justify-between text-[11px] font-semibold">
                        <span className="text-neutral-500">Gantt Progress</span>
                        <span className="text-[#0A0A0A]">
                          {item.milestones.average_progress_percent}%
                        </span>
                      </div>
                      <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-gabay-card-muted">
                        <div
                          style={{
                            width: `${item.milestones.average_progress_percent}%`,
                          }}
                          className="h-full rounded-full bg-gabay-cyan"
                        />
                      </div>
                    </div>

                    <div>
                      <div className="flex justify-between text-[11px] font-semibold">
                        <span className="text-neutral-500">Weekly Tasks</span>
                        <span className="text-[#0A0A0A]">
                          {item.weekly_tasks.completion_rate_percent}%
                        </span>
                      </div>
                      <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-gabay-card-muted">
                        <div
                          style={{
                            width: `${item.weekly_tasks.completion_rate_percent}%`,
                          }}
                          className="h-full rounded-full bg-gabay-cobalt"
                        />
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-neutral-500">ACF Verified</span>
                      <span className="font-bold text-[#0A0A0A]">
                        {item.acfs.verified}/{item.acfs.total_uploaded} (
                        {item.acfs.verification_rate_percent}%)
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Right Narrow Queue Card */}
          <section className="gabay-card bg-[#E5E7EB]/45 p-5 lg:col-span-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-[#0A0A0A]">
                ACF Verification Queue
              </h2>
              <Link
                href="/adviser/acf-verification"
                className="text-xs font-semibold text-gabay-link hover:underline"
              >
                Open Queue
              </Link>
            </div>

            <div className="mt-4 space-y-3">
              {pendingAcfs.length === 0 ? (
                <p className="rounded-xl bg-white p-4 text-center text-xs text-neutral-500">
                  All uploaded ACFs have been verified.
                </p>
              ) : (
                pendingAcfs.map((acf) => (
                  <Link
                    key={acf.id}
                    href="/adviser/acf-verification"
                    className="block rounded-xl border border-gabay-border bg-white p-3.5 transition hover:border-gabay-cyan"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-[#0A0A0A]">
                        {acf.group_code.split("·")[0]?.trim()} · ACF #
                        {acf.consultation_number}
                      </span>
                      <StatusBadge status="pending" variant="text" />
                    </div>
                    <p className="mt-1 line-clamp-2 text-[11px] text-neutral-600">
                      {acf.topic_summary}
                    </p>
                    <p className="mt-1.5 text-[10px] text-neutral-400">
                      {acf.consultation_date} · {acf.file_name}
                    </p>
                  </Link>
                ))
              )}
            </div>
          </section>
        </div>

        {/* ROW 3: Bottom Split — Left Recent Observations (5 cols) + Right Latest Manuscript Submissions (7 cols) */}
        <div className="grid gap-5 lg:grid-cols-12">
          <section className="gabay-card bg-[#E5E7EB]/45 p-5 lg:col-span-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <NotebookPen className="h-4 w-4 text-[#0A0A0A]" />
                <h2 className="text-sm font-bold text-[#0A0A0A]">
                  Recent Advisee Observations
                </h2>
              </div>
              <Link
                href="/adviser/advisees"
                className="text-xs font-semibold text-gabay-link hover:underline"
              >
                Log New
              </Link>
            </div>
            <div className="mt-3 space-y-2.5">
              {PREVIEW_OBSERVATIONS.map((obs) => (
                <div
                  key={obs.id}
                  className="rounded-xl border border-gabay-border bg-white p-3.5 text-xs"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-[#0A0A0A]">
                      Group 1 · Week {obs.week_number}
                    </span>
                    <StatusBadge status={obs.attendance_status} />
                  </div>
                  <p className="mt-1.5 text-neutral-600">{obs.notes}</p>
                </div>
              ))}
            </div>
          </section>

          <section className="gabay-card bg-[#E5E7EB]/45 p-5 lg:col-span-7">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-[#0A0A0A]">
                Latest Drafts &amp; Endorsement Readiness
              </h2>
              <span className="text-xs text-neutral-500">
                Adviser: {user?.full_name}
              </span>
            </div>
            <div className="mt-3 space-y-2.5">
              {groups.map((g) => {
                const latest = PREVIEW_GROUP_MANUSCRIPTS[g.id]?.[0];
                return (
                  <div
                    key={g.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-gabay-border bg-white p-3.5 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-bold text-[#0A0A0A]">
                        {g.group_code} —{" "}
                        {latest
                          ? `v${latest.version_number} (${latest.chapter_scope})`
                          : "No drafts yet"}
                      </p>
                      <p className="mt-0.5 truncate text-neutral-500">
                        {latest?.file_name || g.title}
                      </p>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <StatusBadge
                        status={latest?.status || g.term_status}
                      />
                      <Link
                        href="/adviser/advisees"
                        className="font-semibold text-gabay-link hover:underline"
                      >
                        Review
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      </div>
    </AppShell>
  );
}
