"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  CalendarRange,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  FileText,
  NotebookPen,
  ShieldCheck,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { StatusBadge } from "@/components/StatusBadge";
import { useAuth } from "@/hooks/useAuth";
import { api } from "@/lib/api";
import {
  getPreviewAnalytics,
  getPreviewFsmState,
  getPreviewGroup,
  PREVIEW_ACFS,
  PREVIEW_MANUSCRIPTS,
  PREVIEW_MILESTONES,
  PREVIEW_OBSERVATIONS,
  PREVIEW_TASKS,
} from "@/lib/preview-data";
import type {
  AcfRecord,
  AdviseeObservation,
  FsmState,
  GroupAnalytics,
  GroupDetail,
  ManuscriptVersion,
  Milestone,
  WeeklyTask,
} from "@/lib/types";

export default function StudentDashboardPage() {
  const { groups, isPreviewMode, previewProgram, setPreviewProgram } = useAuth();
  const groupId = groups[0]?.id;

  const [group, setGroup] = useState<GroupDetail>(() =>
    getPreviewGroup(previewProgram)
  );
  const [fsm, setFsm] = useState<FsmState>(() =>
    getPreviewFsmState(previewProgram)
  );
  const [analytics, setAnalytics] = useState<GroupAnalytics>(() =>
    getPreviewAnalytics(previewProgram)
  );
  const [milestones, setMilestones] = useState<Milestone[]>(PREVIEW_MILESTONES);
  const [tasks, setTasks] = useState<WeeklyTask[]>(PREVIEW_TASKS);
  const [manuscripts, setManuscripts] =
    useState<ManuscriptVersion[]>(PREVIEW_MANUSCRIPTS);
  const [acfs, setAcfs] = useState<AcfRecord[]>(PREVIEW_ACFS);
  const [observations, setObservations] =
    useState<AdviseeObservation[]>(PREVIEW_OBSERVATIONS);
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reviewNotice, setReviewNotice] = useState<string | null>(null);

  const hasUploadedDraft =
    fsm.prerequisites?.has_uploaded_draft ?? manuscripts.length > 0;
  const hasVerifiedAcf =
    fsm.prerequisites?.has_verified_acf ??
    acfs.some((a) => a.verification_status === "verified");

  const handleSubmitForReview = async () => {
    setReviewNotice(null);
    if (!hasUploadedDraft || !hasVerifiedAcf) {
      setReviewNotice(
        "Cannot submit for adviser review yet: upload at least one manuscript draft and have at least one adviser-verified ACF for this term."
      );
      return;
    }
    setSubmittingReview(true);
    try {
      if (!isPreviewMode && groupId) {
        await api.submitForReview(
          groupId,
          "Submitted current term draft and verified ACF for adviser review."
        );
        const updatedFsm = await api.getFsmState(groupId);
        setFsm(updatedFsm);
        setGroup((prev) => ({
          ...prev,
          term_status: updatedFsm.term_status,
          term_status_label: updatedFsm.term_status_label,
        }));
      } else {
        setFsm((prev) => ({
          ...prev,
          term_status: "under_review",
          term_status_label: "Submitted for Review",
        }));
        setGroup((prev) => ({
          ...prev,
          term_status: "under_review",
          term_status_label: "Submitted for Review",
        }));
      }
      setReviewNotice(
        "Group status updated to Submitted for Review. Your adviser has been notified."
      );
    } catch (err) {
      setReviewNotice(
        err instanceof Error ? err.message : "Failed to submit for review."
      );
    } finally {
      setSubmittingReview(false);
    }
  };

  useEffect(() => {
    if (isPreviewMode || !groupId) {
      setGroup(getPreviewGroup(previewProgram));
      setFsm(getPreviewFsmState(previewProgram));
      setAnalytics(getPreviewAnalytics(previewProgram));
      return;
    }

    Promise.all([
      api.getGroup(groupId),
      api.getFsmState(groupId),
      api.getGroupAnalytics(groupId),
      api.listMilestones(groupId),
      api.listTasks(groupId),
      api.listManuscripts(groupId),
      api.listAcfs(groupId),
      api.listObservations(groupId),
    ])
      .then(([g, f, a, ms, ts, mvs, acfRows, obsRows]) => {
        setGroup(g);
        setFsm(f);
        setAnalytics(a);
        setMilestones(ms);
        setTasks(ts);
        setManuscripts(mvs);
        setAcfs(acfRows);
        setObservations(obsRows);
      })
      .catch(() => {
        // Retain graceful preview state if backend is offline
      });
  }, [groupId, isPreviewMode, previewProgram]);

  // Build the 4 outlined FSM Phase Stepper cards matching the Figma student-dashboard top row
  const stepperCards =
    fsm.program === "BSCS"
      ? [
          ...fsm.track.map((step, i) => ({
            stepNumber: `Phase ${i + 1}`,
            title: step.label,
            subtitle:
              step.state === "completed"
                ? "Cleared & Advanced"
                : step.state === "current"
                ? fsm.term_status_label
                : "Upcoming Term",
            state: step.state,
          })),
          {
            stepNumber: "Phase 4",
            title: "Final Defense & Archive",
            subtitle:
              fsm.term_status === "archived"
                ? "Archived in Repository"
                : "Coordinator Clearance",
            state:
              fsm.term_status === "archived"
                ? ("completed" as const)
                : ("upcoming" as const),
          },
        ]
      : [
          {
            stepNumber: "Term 1",
            title: fsm.track[0]?.label ?? "Capstone 1",
            subtitle:
              fsm.track[0]?.state === "completed"
                ? "Cleared & Advanced"
                : fsm.term_status_label,
            state: fsm.track[0]?.state ?? ("current" as const),
          },
          {
            stepNumber: "Gate 1",
            title: "Proposal Endorsement",
            subtitle:
              fsm.current_term === "capstone_2"
                ? "Endorsed & Cleared"
                : "Adviser Verification",
            state:
              fsm.current_term === "capstone_2"
                ? ("completed" as const)
                : ("upcoming" as const),
          },
          {
            stepNumber: "Term 2",
            title: fsm.track[1]?.label ?? "Capstone 2",
            subtitle:
              fsm.track[1]?.state === "current"
                ? fsm.term_status_label
                : fsm.track[1]?.state === "completed"
                ? "Completed"
                : "Upcoming Term",
            state: fsm.track[1]?.state ?? ("upcoming" as const),
          },
          {
            stepNumber: "Gate 2",
            title: "Final Defense & Archive",
            subtitle:
              fsm.term_status === "archived"
                ? "Archived in Repository"
                : "Coordinator Clearance",
            state:
              fsm.term_status === "archived"
                ? ("completed" as const)
                : ("upcoming" as const),
          },
        ];

  const rightSlot = (
    <div className="flex flex-wrap items-center gap-2">
      {isPreviewMode && (
        <div className="flex items-center rounded-full border border-gabay-border bg-white p-0.5 text-xs">
          {(["BSCS", "BSIT"] as const).map((prog) => (
            <button
              key={prog}
              type="button"
              onClick={() => setPreviewProgram(prog)}
              className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                previewProgram === prog
                  ? "bg-gabay-black text-white"
                  : "text-neutral-600 hover:text-black"
              }`}
            >
              {prog} Track
            </button>
          ))}
        </div>
      )}
      <span className="rounded-lg border border-gabay-border bg-white px-3 py-1.5 text-xs font-semibold text-neutral-700 shadow-card">
        {group.group_code}
      </span>
    </div>
  );

  return (
    <AppShell
      breadcrumb="Dashboard"
      title="Dashboard"
      rightSlot={rightSlot}
      canvasBg="subtle"
    >
      <div className="space-y-5">
        {/* ROW 1: 4 Black-Bordered FSM Phase Stepper Cards (Direct from Figma student-dashboard) */}
        <section aria-label="Curriculum FSM Stepper">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {stepperCards.map((card) => {
              const isCurrent = card.state === "current";
              const isCompleted = card.state === "completed";
              return (
                <div
                  key={card.stepNumber}
                  className={`rounded-card border-[1.5px] px-4 py-3.5 transition ${
                    isCurrent
                      ? "border-black bg-white shadow-card-md ring-2 ring-gabay-cyan/30"
                      : isCompleted
                      ? "border-black bg-white"
                      : "border-black/75 bg-white/80"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-500">
                      {card.stepNumber}
                    </span>
                    {isCompleted ? (
                      <CheckCircle2 className="h-4 w-4 text-gabay-status-verified" />
                    ) : isCurrent ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-gabay-cyan px-2 py-0.5 text-[10px] font-bold text-white">
                        Active
                      </span>
                    ) : (
                      <Clock className="h-3.5 w-3.5 text-neutral-400" />
                    )}
                  </div>
                  <p className="mt-1.5 text-sm font-bold text-[#0A0A0A]">
                    {card.title}
                  </p>
                  <p className="mt-0.5 text-xs text-neutral-500">
                    {card.subtitle}
                  </p>
                </div>
              );
            })}
          </div>
        </section>

        {/* ROW 2: 4 Clean White KPI Summary Cards (Direct from Figma student-dashboard) */}
        <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <div className="gabay-card p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-neutral-500">
                Gantt Progress
              </span>
              <CalendarRange className="h-4 w-4 text-gabay-cyan" />
            </div>
            <p className="mt-2.5 text-2xl font-bold text-[#0A0A0A]">
              {analytics.milestones.average_progress_percent}%
            </p>
            <p className="mt-1 text-xs text-neutral-500">
              {analytics.milestones.in_progress} active ·{" "}
              {analytics.milestones.total} total milestones
            </p>
          </div>

          <div className="gabay-card p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-neutral-500">
                Weekly Deliverables
              </span>
              <CheckCircle2 className="h-4 w-4 text-gabay-status-verified" />
            </div>
            <p className="mt-2.5 text-2xl font-bold text-[#0A0A0A]">
              {analytics.weekly_tasks.done}/{analytics.weekly_tasks.total}
            </p>
            <p className="mt-1 text-xs text-neutral-500">
              {analytics.weekly_tasks.completion_rate_percent}% completed ·{" "}
              {analytics.weekly_tasks.for_review} in review
            </p>
          </div>

          <div className="gabay-card p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-neutral-500">
                Verified ACFs
              </span>
              <ClipboardCheck className="h-4 w-4 text-gabay-cobalt" />
            </div>
            <p className="mt-2.5 text-2xl font-bold text-[#0A0A0A]">
              {analytics.acfs.verified}/{analytics.acfs.total_uploaded}
            </p>
            <p className="mt-1 text-xs text-neutral-500">
              {analytics.acfs.pending} pending · {analytics.acfs.rejected}{" "}
              returned
            </p>
          </div>

          <div className="gabay-card p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-neutral-500">
                Manuscript Drafts
              </span>
              <FileText className="h-4 w-4 text-gabay-charcoal" />
            </div>
            <p className="mt-2.5 text-2xl font-bold text-[#0A0A0A]">
              v{manuscripts[0]?.version_number ?? 0}
            </p>
            <p className="mt-1 text-xs text-neutral-500">
              {manuscripts.length} version(s) · {group.current_term_label}
            </p>
          </div>
        </section>

        {/* ROW 3: 2-Column Workspace Overview (Wide Left Stack + Narrow Right Stack — Direct from Figma) */}
        <div className="grid gap-5 lg:grid-cols-12">
          {/* Left Wide Column (8 cols) */}
          <div className="space-y-5 lg:col-span-8">
            {/* Project Overview & Active Milestones */}
            <section className="gabay-card p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="rounded-full bg-gabay-black px-2.5 py-0.5 text-[11px] font-semibold text-white">
                      {group.program}
                    </span>
                    <StatusBadge status={group.term_status} />
                  </div>
                  <h2 className="mt-2 text-base font-bold text-[#0A0A0A]">
                    {group.title}
                  </h2>
                  <p className="mt-1 text-xs text-neutral-500">
                    Adviser: {group.adviser_name || "Unassigned"} · AY{" "}
                    {group.academic_year} · {group.members.length} members
                  </p>
                </div>
                <Link
                  href="/student/gantt-chart"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-gabay-link hover:underline"
                >
                  Open Gantt Chart
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              <div className="mt-5 space-y-3">
                {milestones.slice(0, 3).map((m, idx) => {
                  const barColors = [
                    "bg-gabay-gantt-red",
                    "bg-gabay-gantt-blue",
                    "bg-gabay-cyan",
                  ];
                  return (
                    <div
                      key={m.id}
                      className="rounded-lg bg-gabay-canvas p-3.5"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-[#0A0A0A]">
                          {m.title}
                        </span>
                        <span className="font-bold text-neutral-700">
                          {m.progress_percent}%
                        </span>
                      </div>
                      <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-neutral-200">
                        <div
                          style={{ width: `${m.progress_percent}%` }}
                          className={`h-full rounded-full ${barColors[idx % barColors.length]}`}
                        />
                      </div>
                      <div className="mt-1.5 flex items-center justify-between text-[11px] text-neutral-500">
                        <span>
                          {m.start_date} → {m.end_date}
                        </span>
                        <StatusBadge status={m.status} variant="text" />
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Active Weekly Deliverables & Latest Drafts */}
            <section className="gabay-card p-6">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-[#0A0A0A]">
                  Week 6 Active Deliverables
                </h2>
                <Link
                  href="/student/weekly-tasks"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-gabay-link hover:underline"
                >
                  View Board
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              <div className="mt-4 divide-y divide-gabay-border">
                {tasks.slice(0, 5).map((task) => (
                  <div
                    key={task.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm"
                  >
                    <div className="min-w-0">
                      <p className="font-medium text-[#0A0A0A]">{task.title}</p>
                      <p className="text-xs text-neutral-500">
                        {task.assigned_to_name || "Unassigned"}
                        {task.due_date ? ` · Due ${task.due_date}` : ""}
                      </p>
                    </div>
                    <StatusBadge status={task.status} />
                  </div>
                ))}
              </div>
            </section>
          </div>

          {/* Right Narrow Column (4 cols) */}
          <div className="space-y-5 lg:col-span-4">
            {/* Adviser Endorsement & Recent Observation */}
            <section className="gabay-card p-5">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-[#0A0A0A]">
                  Adviser Observations
                </h2>
                <NotebookPen className="h-4 w-4 text-neutral-400" />
              </div>

              <div className="mt-3 rounded-lg border border-gabay-border bg-gabay-canvas p-3.5">
                <div className="flex items-center gap-2 text-xs font-semibold text-neutral-800">
                  <ShieldCheck className="h-4 w-4 text-gabay-cyan" />
                  <span>
                    FSM Gate:{" "}
                    {group.term_status === "endorsed_for_defense"
                      ? "Endorsed for Defense"
                      : group.term_status === "under_review"
                      ? "Submitted for Adviser Review"
                      : "In Progress"}
                  </span>
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5 text-[11px]">
                  <StatusBadge
                    label={hasUploadedDraft ? "Draft Uploaded ✓" : "Draft Required"}
                    tone={hasUploadedDraft ? "verified" : "returned"}
                  />
                  <StatusBadge
                    label={hasVerifiedAcf ? "Verified ACF ✓" : "Verified ACF Required"}
                    tone={hasVerifiedAcf ? "verified" : "returned"}
                  />
                </div>
                {group.term_status === "in_progress" && (
                  <button
                    type="button"
                    disabled={submittingReview || !hasUploadedDraft || !hasVerifiedAcf}
                    onClick={() => void handleSubmitForReview()}
                    className="gabay-btn-dark mt-3 w-full py-2 text-xs"
                  >
                    {submittingReview
                      ? "Submitting..."
                      : "Submit for Adviser Review"}
                  </button>
                )}
                {reviewNotice && (
                  <p className="mt-2 text-[11px] font-medium text-gabay-link">
                    {reviewNotice}
                  </p>
                )}
              </div>

              <div className="mt-4 space-y-3">
                {observations.slice(0, 2).map((obs) => (
                  <div
                    key={obs.id}
                    className="rounded-lg border border-gabay-border p-3 text-xs"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-[#0A0A0A]">
                        Week {obs.week_number}
                      </span>
                      <span className="text-neutral-500">
                        {obs.observation_date}
                      </span>
                    </div>
                    <p className="mt-1.5 text-neutral-700">{obs.notes}</p>
                    {obs.action_items && (
                      <p className="mt-1.5 text-[11px] font-medium text-gabay-link">
                        Next: {obs.action_items}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </section>

            {/* ACF Compliance Snapshot */}
            <section className="gabay-card p-5">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-[#0A0A0A]">
                  Recent ACFs
                </h2>
                <Link
                  href="/student/acf-tracker"
                  className="text-xs font-semibold text-gabay-link hover:underline"
                >
                  Open Tracker
                </Link>
              </div>

              <ul className="mt-3 space-y-2.5">
                {acfs.slice(0, 3).map((acf) => (
                  <li
                    key={acf.id}
                    className="flex items-center justify-between rounded-lg bg-gabay-canvas px-3 py-2.5 text-xs"
                  >
                    <div className="min-w-0 pr-2">
                      <p className="truncate font-semibold text-[#0A0A0A]">
                        ACF #{acf.consultation_number}
                      </p>
                      <p className="truncate text-[11px] text-neutral-500">
                        {acf.consultation_date}
                      </p>
                    </div>
                    <StatusBadge
                      status={acf.verification_status}
                      variant="text"
                    />
                  </li>
                ))}
              </ul>
            </section>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
