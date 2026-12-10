"use client";

import { useEffect, useState } from "react";
import {
  Archive,
  ArrowRight,
  BarChart3,
  CheckCircle2,
  ClipboardCheck,
  Download,
  FolderKanban,
  RotateCcw,
  ShieldCheck,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { StatusBadge } from "@/components/StatusBadge";
import { useAuth } from "@/hooks/useAuth";
import { api } from "@/lib/api";
import {
  PREVIEW_GROUP_ANALYTICS_LIST,
  PREVIEW_GROUPS_CATALOG,
} from "@/lib/preview-portal-data";
import {
  TERM_LABELS,
  type CurriculumTerm,
  type GroupAnalytics,
  type GroupDetail,
  type ProgramType,
} from "@/lib/types";

function getNextCurriculumTerm(
  program: ProgramType,
  term: CurriculumTerm
): CurriculumTerm | null {
  if (program === "BSCS") {
    if (term === "methods_of_research") return "thesis_1";
    if (term === "thesis_1") return "thesis_2";
    return null;
  }
  if (term === "capstone_1") return "capstone_2";
  return null;
}

export default function CoordinatorDashboardPage() {
  const { isPreviewMode } = useAuth();

  const [groups, setGroups] = useState<GroupDetail[]>(PREVIEW_GROUPS_CATALOG);
  const [analytics, setAnalytics] = useState<GroupAnalytics[]>(
    PREVIEW_GROUP_ANALYTICS_LIST
  );
  const [programFilter, setProgramFilter] = useState<"ALL" | ProgramType>(
    "ALL"
  );
  const [clearanceMap, setClearanceMap] = useState<Record<string, boolean>>({});
  const [remarksMap, setRemarksMap] = useState<Record<string, string>>({});
  const [rollbackGroupId, setRollbackGroupId] = useState<string>(
    PREVIEW_GROUPS_CATALOG[1]?.id ?? ""
  );
  const [rollbackReason, setRollbackReason] = useState("");
  const [rollbackPrevTerm, setRollbackPrevTerm] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (isPreviewMode) return;
    Promise.all([api.listGroups(), api.getOverviewAnalytics()])
      .then(([gs, ov]) => {
        if (gs.length > 0) setGroups(gs);
        if (ov.groups.length > 0) setAnalytics(ov.groups);
      })
      .catch(() => {});
  }, [isPreviewMode]);

  const filteredAnalytics =
    programFilter === "ALL"
      ? analytics
      : analytics.filter((g) => g.program === programFilter);

  const avgMilestone =
    filteredAnalytics.length > 0
      ? Math.round(
          filteredAnalytics.reduce(
            (sum, g) => sum + g.milestones.average_progress_percent,
            0
          ) / filteredAnalytics.length
        )
      : 0;

  const avgTasks =
    filteredAnalytics.length > 0
      ? Math.round(
          filteredAnalytics.reduce(
            (sum, g) => sum + g.weekly_tasks.completion_rate_percent,
            0
          ) / filteredAnalytics.length
        )
      : 0;

  const avgAcf =
    filteredAnalytics.length > 0
      ? Math.round(
          filteredAnalytics.reduce(
            (sum, g) => sum + g.acfs.verification_rate_percent,
            0
          ) / filteredAnalytics.length
        )
      : 0;

  const endorsedGroups = groups.filter(
    (g) => g.term_status === "endorsed_for_defense"
  );

  const handleAdvanceTerm = async (group: GroupDetail) => {
    const nextTerm = getNextCurriculumTerm(group.program, group.current_term);
    if (!nextTerm) return;
    if (!clearanceMap[group.id]) return;
    setNotice(null);

    if (!isPreviewMode) {
      await api
        .advanceGroupTerm(group.id, true, remarksMap[group.id] || undefined)
        .catch(() => {});
    }

    setGroups((prev) =>
      prev.map((g) =>
        g.id === group.id
          ? {
              ...g,
              current_term: nextTerm,
              current_term_label: TERM_LABELS[nextTerm],
              term_status: "in_progress",
              term_status_label: "In Progress",
              endorsed_at: null,
            }
          : g
      )
    );
    setAnalytics((prev) =>
      prev.map((a) =>
        a.group_id === group.id
          ? { ...a, current_term: nextTerm, term_status: "in_progress" }
          : a
      )
    );
    setNotice(
      `Officially advanced ${group.group_code} to ${TERM_LABELS[nextTerm]} (Post-defense clearance recorded).`
    );
  };

  const handleArchiveProject = async (group: GroupDetail) => {
    if (!clearanceMap[group.id]) return;
    setNotice(null);

    if (!isPreviewMode) {
      await api
        .archiveGroup(group.id, true, remarksMap[group.id] || undefined)
        .catch(() => {});
    }

    setGroups((prev) =>
      prev.map((g) =>
        g.id === group.id
          ? {
              ...g,
              term_status: "archived",
              term_status_label: "Archived / Completed",
              archived_at: new Date().toISOString(),
            }
          : g
      )
    );
    setAnalytics((prev) =>
      prev.map((a) =>
        a.group_id === group.id ? { ...a, term_status: "archived" } : a
      )
    );
    setNotice(
      `Archived final manuscript and closed ${group.group_code} (${group.current_term_label}).`
    );
  };

  const handleRollback = async () => {
    const target = groups.find((g) => g.id === rollbackGroupId);
    if (!target) return;
    if (rollbackReason.trim().length < 5) {
      setNotice("Rollback requires a written justification (min. 5 characters).");
      return;
    }
    setNotice(null);

    let nextTerm = target.current_term;
    let nextStatus: GroupDetail["term_status"] = "in_progress";

    if (!isPreviewMode) {
      try {
        const res = await api.rollbackGroup(
          target.id,
          rollbackReason.trim(),
          rollbackPrevTerm
        );
        nextTerm = res.to_term;
        nextStatus = res.to_status;
      } catch (err) {
        setNotice(err instanceof Error ? err.message : "Rollback failed.");
        return;
      }
    } else {
      if (rollbackPrevTerm) {
        if (target.current_term === "thesis_2") nextTerm = "thesis_1";
        else if (target.current_term === "thesis_1")
          nextTerm = "methods_of_research";
        else if (target.current_term === "capstone_2") nextTerm = "capstone_1";
        nextStatus = "in_progress";
      } else if (target.term_status === "archived") {
        nextStatus = "endorsed_for_defense";
      } else {
        nextStatus = "in_progress";
      }
    }

    setGroups((prev) =>
      prev.map((g) =>
        g.id === target.id
          ? {
              ...g,
              current_term: nextTerm,
              current_term_label: TERM_LABELS[nextTerm],
              term_status: nextStatus,
              term_status_label:
                nextStatus === "endorsed_for_defense"
                  ? "Endorsed / Ready for Defense"
                  : "In Progress",
            }
          : g
      )
    );
    setAnalytics((prev) =>
      prev.map((a) =>
        a.group_id === target.id
          ? { ...a, current_term: nextTerm, term_status: nextStatus }
          : a
      )
    );
    setRollbackReason("");
    setRollbackPrevTerm(false);
    setNotice(
      `Coordinator rollback logged for ${target.group_code} → ${TERM_LABELS[nextTerm]} (${nextStatus}).`
    );
  };

  const handleExportCsv = async () => {
    if (!isPreviewMode) {
      try {
        const blob = await api.downloadCsvReport(
          programFilter === "ALL" ? undefined : { program: programFilter }
        );
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = "gabay-summary-report.csv";
        a.click();
        URL.revokeObjectURL(url);
        return;
      } catch {
        // fall through to client CSV export
      }
    }

    const header =
      "group_code,program,current_term,term_status,milestone_avg_pct,weekly_task_pct,acf_verified_pct,manuscripts,observations";
    const rows = filteredAnalytics.map((g) =>
      [
        `"${g.group_code}"`,
        g.program,
        g.current_term,
        g.term_status,
        g.milestones.average_progress_percent,
        g.weekly_tasks.completion_rate_percent,
        g.acfs.verification_rate_percent,
        g.manuscript_versions_count,
        g.observations_count,
      ].join(",")
    );
    const blob = new Blob([[header, ...rows].join("\n")], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "gabay-summary-report.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const termCounts: Array<{ label: string; program: ProgramType; count: number }> =
    [
      {
        label: "Methods of Research",
        program: "BSCS",
        count: groups.filter((g) => g.current_term === "methods_of_research")
          .length,
      },
      {
        label: "Thesis 1",
        program: "BSCS",
        count: groups.filter((g) => g.current_term === "thesis_1").length,
      },
      {
        label: "Thesis 2",
        program: "BSCS",
        count: groups.filter((g) => g.current_term === "thesis_2").length,
      },
      {
        label: "Capstone 1",
        program: "BSIT",
        count: groups.filter((g) => g.current_term === "capstone_1").length,
      },
      {
        label: "Capstone 2",
        program: "BSIT",
        count: groups.filter((g) => g.current_term === "capstone_2").length,
      },
    ];

  const rightSlot = (
    <div className="flex flex-wrap items-center gap-2">
      <div className="inline-flex rounded-full border border-gabay-border bg-gabay-card-muted p-0.5 text-xs">
        {(["ALL", "BSCS", "BSIT"] as const).map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => setProgramFilter(p)}
            className={`rounded-full px-3 py-1 font-semibold transition ${
              programFilter === p
                ? "bg-gabay-black text-white"
                : "text-neutral-600 hover:text-black"
            }`}
          >
            {p}
          </button>
        ))}
      </div>
      <button
        type="button"
        onClick={() => void handleExportCsv()}
        className="gabay-btn-dark text-xs"
      >
        <Download className="h-3.5 w-3.5" />
        Export Report (CSV)
      </button>
    </div>
  );

  return (
    <AppShell breadcrumb="Dashboard" title="Dashboard" rightSlot={rightSlot}>
      {notice && (
        <div className="mb-4 flex items-center justify-between rounded-lg border border-gabay-cyan/40 bg-[#E0F7FE] px-4 py-2.5 text-xs font-medium text-[#0369A1]">
          <span>{notice}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="font-bold hover:underline"
          >
            Dismiss
          </button>
        </div>
      )}

      <div className="space-y-5">
        {/* ROW 1: 4 Macro Analytics KPI Cards (Direct from Figma Coordinator Dashboard) */}
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-card bg-[#E5E7EB]/60 p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-neutral-600">
                Tracked Groups
              </span>
              <FolderKanban className="h-4 w-4 text-[#0A0A0A]" />
            </div>
            <p className="mt-2 text-2xl font-bold text-[#0A0A0A]">
              {filteredAnalytics.length}
            </p>
            <p className="mt-0.5 text-[11px] text-neutral-500">
              {groups.filter((g) => g.term_status === "archived").length}{" "}
              archived · {endorsedGroups.length} endorsed
            </p>
          </div>

          <div className="rounded-card bg-[#E5E7EB]/60 p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-neutral-600">
                Avg. Milestone Progress
              </span>
              <BarChart3 className="h-4 w-4 text-gabay-cyan" />
            </div>
            <p className="mt-2 text-2xl font-bold text-[#0A0A0A]">
              {avgMilestone}%
            </p>
            <p className="mt-0.5 text-[11px] text-neutral-500">
              Across active Gantt timelines
            </p>
          </div>

          <div className="rounded-card bg-[#E5E7EB]/60 p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-neutral-600">
                Weekly Task Completion
              </span>
              <CheckCircle2 className="h-4 w-4 text-gabay-cobalt" />
            </div>
            <p className="mt-2 text-2xl font-bold text-[#0A0A0A]">{avgTasks}%</p>
            <p className="mt-0.5 text-[11px] text-neutral-500">
              Average deliverable completion rate
            </p>
          </div>

          <div className="rounded-card bg-[#E5E7EB]/60 p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-neutral-600">
                ACF Compliance Rate
              </span>
              <ClipboardCheck className="h-4 w-4 text-gabay-status-verified" />
            </div>
            <p className="mt-2 text-2xl font-bold text-gabay-status-verified">
              {avgAcf}%
            </p>
            <p className="mt-0.5 text-[11px] text-neutral-500">
              Digitally verified consultation logs
            </p>
          </div>
        </section>

        {/* ROW 2: 2 Equal Side-by-Side Cards (Direct from Figma Coordinator Dashboard) */}
        <div className="grid gap-5 lg:grid-cols-12">
          {/* Left Card (6 cols): Program & Curriculum Term Distribution */}
          <section className="gabay-card bg-[#E5E7EB]/45 p-6 lg:col-span-6">
            <h2 className="text-base font-bold text-[#0A0A0A]">
              Curriculum Track Distribution
            </h2>
            <p className="mt-0.5 text-xs text-neutral-500">
              BSCS (3-term thesis track) vs. BSIT (2-term capstone track)
            </p>

            <div className="mt-5 space-y-3.5">
              {termCounts.map((row) => {
                const pct =
                  groups.length > 0
                    ? Math.round((row.count / groups.length) * 100)
                    : 0;
                return (
                  <div
                    key={row.label}
                    className="rounded-xl border border-gabay-border bg-white p-3.5"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold text-white ${
                            row.program === "BSCS"
                              ? "bg-gabay-black"
                              : "bg-gabay-cobalt"
                          }`}
                        >
                          {row.program}
                        </span>
                        <span className="font-semibold text-[#0A0A0A]">
                          {row.label}
                        </span>
                      </div>
                      <span className="font-bold text-[#0A0A0A]">
                        {row.count} group(s)
                      </span>
                    </div>
                    <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-gabay-card-muted">
                      <div
                        style={{ width: `${Math.max(pct, row.count > 0 ? 12 : 0)}%` }}
                        className={`h-full rounded-full ${
                          row.program === "BSCS"
                            ? "bg-gabay-cyan"
                            : "bg-gabay-cobalt"
                        }`}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Right Card (6 cols): Term Advancement & Final Archiving Panel */}
          <section className="gabay-card bg-[#E5E7EB]/45 p-6 lg:col-span-6">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-[#0A0A0A]">
                  Term Advancement &amp; Archiving Queue
                </h2>
                <p className="mt-0.5 text-xs text-neutral-500">
                  Verify adviser endorsement and post-defense clearance before advancing or archiving
                </p>
              </div>
              <ShieldCheck className="h-5 w-5 text-gabay-status-verified" />
            </div>

            <div className="mt-4 space-y-3">
              {endorsedGroups.length === 0 ? (
                <div className="rounded-xl border border-dashed border-gabay-border bg-white p-6 text-center text-xs text-neutral-500">
                  No adviser-endorsed groups currently awaiting term advancement
                  or archiving.
                </div>
              ) : (
                endorsedGroups.map((g) => {
                  const nextTerm = getNextCurriculumTerm(
                    g.program,
                    g.current_term
                  );
                  const cleared = Boolean(clearanceMap[g.id]);
                  return (
                    <div
                      key={g.id}
                      className="rounded-xl border border-gabay-border bg-white p-4 shadow-card"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span className="text-xs font-bold text-[#0A0A0A]">
                            {g.group_code}
                          </span>
                          <span className="ml-2 text-xs text-neutral-500">
                            {g.current_term_label}
                          </span>
                        </div>
                        <StatusBadge status={g.term_status} />
                      </div>
                      <p className="mt-1 truncate text-xs text-neutral-600">
                        {g.title}
                      </p>
                      <p className="mt-0.5 text-[11px] text-neutral-500">
                        Endorsed by {g.adviser_name}
                      </p>

                      <div className="mt-3 space-y-2.5 border-t border-gabay-border pt-3">
                        <label className="flex items-start gap-2 text-xs text-neutral-700">
                          <input
                            type="checkbox"
                            checked={cleared}
                            onChange={(e) =>
                              setClearanceMap((prev) => ({
                                ...prev,
                                [g.id]: e.target.checked,
                              }))
                            }
                            className="mt-0.5 h-3.5 w-3.5 accent-gabay-cobalt"
                          />
                          <span>
                            Confirm <strong>post-defense clearance</strong>{" "}
                            (defense sheet, revision matrix &amp; signed ACFs verified)
                          </span>
                        </label>

                        <div className="flex flex-col gap-2 sm:flex-row">
                          <input
                            value={remarksMap[g.id] ?? ""}
                            onChange={(e) =>
                              setRemarksMap((prev) => ({
                                ...prev,
                                [g.id]: e.target.value,
                              }))
                            }
                            placeholder="Clearance reference / remarks..."
                            className="gabay-input py-1.5 text-xs"
                          />
                          {nextTerm ? (
                            <button
                              type="button"
                              disabled={!cleared}
                              onClick={() => void handleAdvanceTerm(g)}
                              className="gabay-btn-cobalt shrink-0 py-1.5 text-xs"
                            >
                              Advance to {TERM_LABELS[nextTerm]}
                              <ArrowRight className="h-3.5 w-3.5" />
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={!cleared}
                              onClick={() => void handleArchiveProject(g)}
                              className="gabay-btn-dark shrink-0 py-1.5 text-xs"
                            >
                              <Archive className="h-3.5 w-3.5" />
                              Archive Final Project
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Coordinator-Only FSM Rollback Panel (Requires Written Reason) */}
            <div className="mt-5 rounded-xl border border-gabay-border bg-white p-4">
              <div className="flex items-center gap-2">
                <RotateCcw className="h-4 w-4 text-gabay-status-returned" />
                <h3 className="text-xs font-bold text-[#0A0A0A]">
                  Coordinator FSM Rollback (Audit Logged)
                </h3>
              </div>
              <div className="mt-3 space-y-2.5">
                <select
                  value={rollbackGroupId}
                  onChange={(e) => setRollbackGroupId(e.target.value)}
                  className="gabay-input py-1.5 text-xs"
                >
                  {groups.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.group_code} · {g.current_term_label} ({g.term_status})
                    </option>
                  ))}
                </select>
                <input
                  value={rollbackReason}
                  onChange={(e) => setRollbackReason(e.target.value)}
                  placeholder="Required written justification (min 5 chars)..."
                  className="gabay-input py-1.5 text-xs"
                />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="flex items-center gap-2 text-[11px] text-neutral-600">
                    <input
                      type="checkbox"
                      checked={rollbackPrevTerm}
                      onChange={(e) => setRollbackPrevTerm(e.target.checked)}
                      className="h-3.5 w-3.5 accent-gabay-status-returned"
                    />
                    Roll back to previous curriculum term
                  </label>
                  <button
                    type="button"
                    disabled={rollbackReason.trim().length < 5}
                    onClick={() => void handleRollback()}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-gabay-status-returned px-3.5 py-1.5 text-xs font-semibold text-white shadow-btn-sm transition hover:bg-red-800 disabled:opacity-50"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Execute Rollback
                  </button>
                </div>
              </div>
            </div>
          </section>
        </div>

        {/* ROW 3: Full-Width Summary Compliance Report Table (Direct from Figma bottom banner) */}
        <section className="gabay-card p-6">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-[#0A0A0A]">
                Program-Wide Progress &amp; Compliance Report
              </h2>
              <p className="text-xs text-neutral-500">
                Milestone progress, weekly task completion, ACF verification, and draft counts
              </p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-gabay-card-muted text-neutral-600">
                  <th className="rounded-l-lg px-4 py-2.5 font-semibold">
                    Group
                  </th>
                  <th className="px-4 py-2.5 font-semibold">Term &amp; State</th>
                  <th className="px-4 py-2.5 font-semibold">Milestones</th>
                  <th className="px-4 py-2.5 font-semibold">Weekly Tasks</th>
                  <th className="px-4 py-2.5 font-semibold">ACF Compliance</th>
                  <th className="rounded-r-lg px-4 py-2.5 text-right font-semibold">
                    Drafts / Obs
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gabay-border">
                {filteredAnalytics.map((row) => (
                  <tr key={row.group_id} className="hover:bg-gabay-canvas">
                    <td className="px-4 py-3">
                      <p className="font-bold text-[#0A0A0A]">
                        {row.group_code}
                      </p>
                      <p className="max-w-xs truncate text-[11px] text-neutral-500">
                        {row.title}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-[#0A0A0A]">
                        {TERM_LABELS[row.current_term]}
                      </p>
                      <StatusBadge
                        status={row.term_status}
                        variant="text"
                      />
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-bold text-[#0A0A0A]">
                        {row.milestones.average_progress_percent}%
                      </p>
                      <p className="text-[11px] text-neutral-500">
                        {row.milestones.completed}/{row.milestones.total} done ·{" "}
                        {row.milestones.delayed} delayed
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-bold text-[#0A0A0A]">
                        {row.weekly_tasks.completion_rate_percent}%
                      </p>
                      <p className="text-[11px] text-neutral-500">
                        {row.weekly_tasks.done}/{row.weekly_tasks.total} tasks
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-bold text-[#0A0A0A]">
                        {row.acfs.verified}/{row.acfs.total_uploaded} verified
                      </p>
                      <p className="text-[11px] text-neutral-500">
                        {row.acfs.verification_rate_percent}% ·{" "}
                        {row.acfs.pending} pending
                      </p>
                    </td>
                    <td className="px-4 py-3 text-right text-neutral-600">
                      {row.manuscript_versions_count} drafts ·{" "}
                      {row.observations_count} obs
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </AppShell>
  );
}
