"use client";

import { FormEvent, useEffect, useState } from "react";
import { Pencil, Trash2 } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { StatusBadge } from "@/components/StatusBadge";
import { useAuth } from "@/hooks/useAuth";
import { api } from "@/lib/api";
import { getPreviewGroup, PREVIEW_MILESTONES } from "@/lib/preview-data";
import type { GroupDetail, Milestone, MilestoneStatus } from "@/lib/types";

const MONTHS = [
  "August",
  "September",
  "October",
  "November",
  "December",
  "January",
  "February",
  "March",
  "April",
  "May",
];

// Exact 6 vibrant bar colors from Figma Gantt Chart export
const GANTT_BAR_CLASSES = [
  "bg-gabay-gantt-red",
  "bg-gabay-gantt-blue",
  "bg-gabay-gantt-yellow",
  "bg-gabay-gantt-green",
  "bg-gabay-gantt-orange",
  "bg-gabay-gantt-pink",
];

const RANGE_START = new Date("2026-08-01").getTime();
const RANGE_END = new Date("2027-05-31").getTime();
const TOTAL_SPAN = RANGE_END - RANGE_START;
const TODAY_MARKER = new Date("2026-10-15").getTime();

function pctFromDate(dateStr: string): number {
  const ts = new Date(dateStr).getTime();
  if (Number.isNaN(ts)) return 0;
  const clamped = Math.max(RANGE_START, Math.min(RANGE_END, ts));
  return ((clamped - RANGE_START) / TOTAL_SPAN) * 100;
}

export default function StudentGanttChartPage() {
  const { groups, isPreviewMode, previewProgram } = useAuth();
  const groupId = groups[0]?.id;

  const [group, setGroup] = useState<GroupDetail>(() =>
    getPreviewGroup(previewProgram)
  );
  const [milestones, setMilestones] = useState<Milestone[]>(PREVIEW_MILESTONES);
  const [editMode, setEditMode] = useState(false);

  // Bottom "Add a task" inline form matching Figma Gantt Chart
  const [taskName, setTaskName] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isPreviewMode || !groupId) {
      setGroup(getPreviewGroup(previewProgram));
      return;
    }
    Promise.all([api.getGroup(groupId), api.listMilestones(groupId)])
      .then(([g, ms]) => {
        setGroup(g);
        if (ms.length > 0) setMilestones(ms);
      })
      .catch(() => {});
  }, [groupId, isPreviewMode, previewProgram]);

  const todayLeftPct = ((TODAY_MARKER - RANGE_START) / TOTAL_SPAN) * 100;

  const handleAdd = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!taskName.trim() || !startDate || !endDate) return;
    if (new Date(endDate) < new Date(startDate)) {
      setError("End date must be on or after start date.");
      return;
    }
    setSaving(true);
    try {
      if (!isPreviewMode && groupId) {
        const created = await api.createMilestone(groupId, {
          title: taskName.trim(),
          start_date: startDate,
          end_date: endDate,
          sort_order: milestones.length + 1,
        });
        setMilestones((prev) => [...prev, created]);
      } else {
        const created: Milestone = {
          id: `ms-${Date.now()}`,
          group_id: group.id,
          term: group.current_term,
          title: taskName.trim(),
          start_date: startDate,
          end_date: endDate,
          status: "not_started",
          progress_percent: 0,
          sort_order: milestones.length + 1,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        };
        setMilestones((prev) => [...prev, created]);
      }
      setTaskName("");
      setStartDate("");
      setEndDate("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to add milestone.");
    } finally {
      setSaving(false);
    }
  };

  const handleUpdateProgress = async (
    id: string,
    progress: number,
    status?: MilestoneStatus
  ) => {
    const resolvedStatus: MilestoneStatus =
      status ??
      (progress === 100
        ? "completed"
        : progress > 0
        ? "in_progress"
        : "not_started");
    setMilestones((prev) =>
      prev.map((m) =>
        m.id === id
          ? { ...m, progress_percent: progress, status: resolvedStatus }
          : m
      )
    );
    if (!isPreviewMode && groupId) {
      await api
        .updateMilestone(groupId, id, {
          progress_percent: progress,
          status: resolvedStatus,
        })
        .catch(() => {});
    }
  };

  const handleDelete = async (id: string) => {
    setMilestones((prev) => prev.filter((m) => m.id !== id));
    if (!isPreviewMode && groupId) {
      await api.deleteMilestone(groupId, id).catch(() => {});
    }
  };

  return (
    <AppShell breadcrumb="Gantt Chart" title="Gantt Chart">
      {/* Main Thesis Timeline Card (Exact Figma Gantt Chart Layout) */}
      <section className="gabay-card p-6">
        <div className="mb-5 flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-[#0A0A0A]">
              Thesis timeline
            </h2>
            <p className="text-xs text-neutral-500">
              {group.program} · {group.current_term_label} · AY{" "}
              {group.academic_year}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setEditMode((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              editMode
                ? "bg-gabay-black text-white"
                : "text-neutral-700 hover:bg-gabay-card-muted"
            }`}
            title="Toggle milestone editing"
          >
            <Pencil className="h-3.5 w-3.5" />
            {editMode ? "Done Editing" : "Edit"}
          </button>
        </div>

        {/* Scrollable Month Grid */}
        <div className="overflow-x-auto pb-4">
          <div className="min-w-[820px]">
            {/* Header Row: Milestone label + 10 Months */}
            <div className="grid grid-cols-12 border-b border-gabay-border pb-2.5 text-xs font-medium text-neutral-700">
              <div className="col-span-3 pr-3 text-neutral-500">Milestone</div>
              <div className="col-span-9 grid grid-cols-10 text-center">
                {MONTHS.map((month) => (
                  <div key={month}>{month}</div>
                ))}
              </div>
            </div>

            {/* Bars Grid with vertical Today line */}
            <div className="relative">
              {/* Vertical Month Gridlines + Today Line overlay */}
              <div className="pointer-events-none absolute inset-0 grid grid-cols-12">
                <div className="col-span-3" />
                <div className="relative col-span-9 grid grid-cols-10">
                  {MONTHS.map((m) => (
                    <div
                      key={m}
                      className="border-l border-gabay-border/70 first:border-l"
                    />
                  ))}
                  {/* Vertical Today Indicator Line */}
                  <div
                    style={{ left: `${todayLeftPct}%` }}
                    className="absolute bottom-0 top-0 z-10 w-[1.5px] bg-neutral-600"
                  >
                    <span className="absolute -bottom-6 -translate-x-1/2 rounded bg-[#111827] px-2 py-0.5 text-[10px] font-semibold text-white">
                      Today
                    </span>
                  </div>
                </div>
              </div>

              {/* Milestone Rows */}
              <div className="divide-y divide-gabay-border/60">
                {milestones.map((m, idx) => {
                  const left = pctFromDate(m.start_date);
                  const right = pctFromDate(m.end_date);
                  const width = Math.max(right - left, 4.5);
                  const barColor =
                    GANTT_BAR_CLASSES[idx % GANTT_BAR_CLASSES.length];

                  return (
                    <div
                      key={m.id}
                      className="grid grid-cols-12 items-center py-3"
                    >
                      <div className="col-span-3 pr-4">
                        <p className="truncate text-xs font-semibold text-[#0A0A0A]">
                          {m.title}
                        </p>
                        <div className="mt-0.5 flex items-center gap-2 text-[10px] text-neutral-500">
                          <span>
                            {m.start_date.slice(5)} → {m.end_date.slice(5)}
                          </span>
                          <StatusBadge status={m.status} variant="text" />
                        </div>
                      </div>

                      <div className="relative col-span-9 h-7">
                        <div
                          style={{
                            left: `${Math.min(left, 95)}%`,
                            width: `${Math.min(width, 100 - Math.min(left, 95))}%`,
                          }}
                          title={`${m.title} (${m.start_date} to ${m.end_date}) · ${m.progress_percent}%`}
                          className={`absolute top-1/2 h-4 -translate-y-1/2 rounded-[5px] shadow-gantt-bar transition-all ${barColor}`}
                        />
                      </div>

                      {editMode && (
                        <div className="col-span-12 mt-2 flex flex-wrap items-center justify-end gap-3 rounded-lg bg-gabay-canvas px-3 py-2 text-xs">
                          <label className="flex items-center gap-2 text-neutral-600">
                            Progress:
                            <input
                              type="range"
                              min={0}
                              max={100}
                              step={5}
                              value={m.progress_percent}
                              onChange={(e) =>
                                void handleUpdateProgress(
                                  m.id,
                                  Number(e.target.value)
                                )
                              }
                              className="w-28 accent-gabay-cobalt"
                            />
                            <span className="w-8 font-bold text-[#0A0A0A]">
                              {m.progress_percent}%
                            </span>
                          </label>
                          <button
                            type="button"
                            onClick={() => void handleDelete(m.id)}
                            className="inline-flex items-center gap-1 font-semibold text-gabay-status-returned hover:underline"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Remove
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Bottom "Add a task" Section (Exact Figma Gantt Chart Divider + Inline Controls) */}
      <section className="mt-8">
        <h2 className="text-sm font-bold text-[#0A0A0A]">Add a task</h2>
        <div className="mt-1.5 border-t-2 border-black pt-4">
          <form
            onSubmit={handleAdd}
            className="grid items-end gap-4 sm:grid-cols-12"
          >
            <div className="sm:col-span-5">
              <label className="mb-1.5 block text-xs font-medium text-neutral-700">
                Task name
              </label>
              <input
                required
                value={taskName}
                onChange={(e) => setTaskName(e.target.value)}
                placeholder="e.g. Pre-Defense Revision Matrix"
                className="gabay-input shadow-card"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-xs font-medium text-neutral-700">
                Start date
              </label>
              <input
                required
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="gabay-input shadow-card"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-xs font-medium text-neutral-700">
                End date
              </label>
              <input
                required
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="gabay-input shadow-card"
              />
            </div>

            <div className="flex items-center gap-2.5 sm:col-span-3">
              <button
                type="submit"
                disabled={saving}
                className="gabay-btn-cobalt flex-1 py-2.5 text-xs"
              >
                {saving ? "Adding..." : "Add"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setTaskName("");
                  setStartDate("");
                  setEndDate("");
                  setError(null);
                }}
                className="gabay-btn-light flex-1 py-2.5 text-xs"
              >
                Cancel
              </button>
            </div>
          </form>

          {error && (
            <p className="mt-2 text-xs font-semibold text-gabay-status-returned">
              {error}
            </p>
          )}
        </div>
      </section>
    </AppShell>
  );
}
