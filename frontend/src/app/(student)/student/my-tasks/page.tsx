"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  Circle,
  RotateCcw,
  X,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { StatusBadge } from "@/components/StatusBadge";
import { useAuth } from "@/hooks/useAuth";
import { api } from "@/lib/api";
import { usePortalStore } from "@/lib/portal-store";
import type { TaskStatus, WeeklyTask } from "@/lib/types";

export default function StudentMyTasksPage() {
  const { user, groups, isPreviewMode } = useAuth();
  const { sharedTasks: tasks, setSharedTasks: setTasks, updateSharedTask } =
    usePortalStore();
  const groupId = groups[0]?.id;

  const [detailTaskId, setDetailTaskId] = useState<string | null>(null);

  // Completion Validation Modal (minimize human error before finishing a task)
  const [validatingTask, setValidatingTask] = useState<WeeklyTask | null>(null);
  const [confirmChecked, setConfirmChecked] = useState(false);
  const [completionNote, setCompletionNote] = useState("");

  useEffect(() => {
    if (isPreviewMode || !groupId) return;
    api
      .listTasks(groupId)
      .then((rows) => {
        if (rows.length > 0) {
          setTasks(rows);
        }
      })
      .catch(() => {});
  }, [groupId, isPreviewMode, setTasks]);

  const detailTask = tasks.find((t) => t.id === detailTaskId) ?? null;

  const myTasks = tasks.filter(
    (t) =>
      !user ||
      t.assigned_to === user.id ||
      t.assigned_to_name === user.full_name ||
      t.assignees?.some(
        (a) => a.id === user.id || a.full_name === user.full_name
      )
  );
  const activeTodos = myTasks.filter((t) => t.status !== "done");
  const finishedTasks = tasks.filter((t) => t.status === "done");

  const openCompleteValidation = (task: WeeklyTask) => {
    setDetailTaskId(null);
    setValidatingTask(task);
    setConfirmChecked(false);
    setCompletionNote("");
  };

  const handleConfirmComplete = async (e: FormEvent) => {
    e.preventDefault();
    if (!validatingTask || !confirmChecked) return;
    const completedAt = new Date().toISOString();
    updateSharedTask(validatingTask.id, {
      status: "done",
      completed_at: completedAt,
      description: completionNote.trim()
        ? `${validatingTask.description ? `${validatingTask.description} · ` : ""}Verified: ${completionNote.trim()}`
        : validatingTask.description,
    });
    if (!isPreviewMode && groupId) {
      await api
        .updateTask(groupId, validatingTask.id, { status: "done" })
        .catch(() => {});
    }
    setValidatingTask(null);
  };

  const handleReopenTask = async (task: WeeklyTask) => {
    const nextStatus: TaskStatus = "in_progress";
    updateSharedTask(task.id, { status: nextStatus, completed_at: null });
    if (!isPreviewMode && groupId) {
      await api
        .updateTask(groupId, task.id, { status: nextStatus })
        .catch(() => {});
    }
  };

  return (
    <AppShell breadcrumb="My Tasks" title="My Task">
      {/* Row 1: 4 Stat Cards */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="gabay-card bg-gabay-canvas p-4">
          <p className="text-xs font-medium text-neutral-500">Assigned to Me</p>
          <p className="mt-2 text-2xl font-bold text-[#0A0A0A]">
            {myTasks.length}
          </p>
        </div>
        <div className="gabay-card bg-gabay-canvas p-4">
          <p className="text-xs font-medium text-neutral-500">To Do</p>
          <p className="mt-2 text-2xl font-bold text-[#0A0A0A]">
            {myTasks.filter((t) => t.status === "todo").length}
          </p>
        </div>
        <div className="gabay-card bg-gabay-canvas p-4">
          <p className="text-xs font-medium text-neutral-500">
            In Progress / Review
          </p>
          <p className="mt-2 text-2xl font-bold text-gabay-cyan">
            {
              myTasks.filter(
                (t) => t.status === "in_progress" || t.status === "for_review"
              ).length
            }
          </p>
        </div>
        <div className="gabay-card bg-gabay-canvas p-4">
          <p className="text-xs font-medium text-neutral-500">Completed</p>
          <p className="mt-2 text-2xl font-bold text-gabay-status-verified">
            {finishedTasks.length}
          </p>
        </div>
      </section>

      {/* Row 2: Balanced 2-Column Layout (To-Do List + Finished Tasks; Task Details opens as compact modal on click) */}
      <div className="mt-6 grid items-start gap-5 lg:grid-cols-12">
        <div className="space-y-5 lg:col-span-7">
          {/* To-Do List Card with Validation on Completion */}
          <section className="gabay-card p-5">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-sm font-bold text-[#0A0A0A]">
                  To-Do List — Priority Deliverables
                </h2>
                <p className="text-[11px] text-neutral-500">
                  Check off a task to validate completion, or click a row for
                  details
                </p>
              </div>
              <Link
                href="/student/weekly-tasks"
                className="inline-flex items-center gap-1 text-xs font-semibold text-gabay-link hover:underline"
              >
                Weekly Board <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>
            <div className="mt-3 divide-y divide-gabay-border">
              {activeTodos.length === 0 ? (
                <p className="py-6 text-center text-xs text-neutral-500">
                  All assigned tasks are finished!
                </p>
              ) : (
                activeTodos.map((task) => (
                  <div
                    key={task.id}
                    onClick={() => setDetailTaskId(task.id)}
                    className="flex cursor-pointer items-center justify-between gap-3 rounded-lg px-2 py-3 transition hover:bg-gabay-canvas"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          openCompleteValidation(task);
                        }}
                        title="Check to validate & complete task"
                        className="flex h-5 w-5 shrink-0 items-center justify-center rounded border border-neutral-300 bg-white text-transparent transition hover:border-gabay-status-verified hover:text-gabay-status-verified"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                      </button>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-[#0A0A0A]">
                          {task.title}
                        </p>
                        <p className="text-xs text-neutral-500">
                          Week {task.week_number}
                          {task.due_date ? ` · Due ${task.due_date}` : ""}
                        </p>
                      </div>
                    </div>
                    <StatusBadge status={task.status} />
                  </div>
                ))
              )}
            </div>
          </section>

          {/* All Group Deliverables */}
          <section className="gabay-card p-5">
            <h2 className="text-sm font-bold text-[#0A0A0A]">
              All Group Deliverables
            </h2>
            <div className="mt-3 divide-y divide-gabay-border">
              {tasks.map((task) => (
                <div
                  key={task.id}
                  onClick={() => setDetailTaskId(task.id)}
                  className="flex cursor-pointer items-center justify-between gap-3 rounded-lg px-2 py-2.5 hover:bg-gabay-canvas"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    {task.status === "done" ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-gabay-status-verified" />
                    ) : (
                      <Circle className="h-4 w-4 shrink-0 text-neutral-300" />
                    )}
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-[#0A0A0A]">
                        {task.title}
                      </p>
                      <p className="text-[11px] text-neutral-500">
                        {task.assigned_to_name || "Unassigned"} · Week{" "}
                        {task.week_number}
                      </p>
                    </div>
                  </div>
                  <StatusBadge status={task.status} variant="text" />
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* Right Column: Finished Tasks Card (compact, self-start) */}
        <section className="gabay-card p-5 lg:col-span-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-[#0A0A0A]">
                Finished Tasks ({finishedTasks.length})
              </h2>
              <p className="text-[11px] text-neutral-500">
                Validated and completed group deliverables
              </p>
            </div>
            <StatusBadge label="Verified Done" tone="verified" />
          </div>
          <div className="mt-3 divide-y divide-gabay-border">
            {finishedTasks.length === 0 ? (
              <p className="py-5 text-center text-xs text-neutral-500">
                No finished tasks yet.
              </p>
            ) : (
              finishedTasks.map((task) => (
                <div
                  key={task.id}
                  onClick={() => setDetailTaskId(task.id)}
                  className="flex cursor-pointer items-center justify-between gap-3 rounded-lg px-2 py-2.5 hover:bg-gabay-canvas"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-gabay-status-verified" />
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-neutral-700">
                        {task.title}
                      </p>
                      <p className="text-[11px] text-neutral-500">
                        {task.assigned_to_name || "Group"} · Week{" "}
                        {task.week_number}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      void handleReopenTask(task);
                    }}
                    className="inline-flex shrink-0 items-center gap-1 text-[11px] font-semibold text-neutral-600 hover:text-black hover:underline"
                  >
                    <RotateCcw className="h-3 w-3" />
                    Reopen
                  </button>
                </div>
              ))
            )}
          </div>
        </section>
      </div>

      {/* Compact Task Details Popup Modal */}
      {detailTask && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-panel border border-gabay-border bg-white p-6 shadow-card-md">
            <div className="flex items-start justify-between gap-3">
              <StatusBadge status={detailTask.status} />
              <button
                type="button"
                onClick={() => setDetailTaskId(null)}
                className="rounded-lg p-1 text-neutral-400 hover:bg-gabay-card-muted hover:text-black"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <h3 className="mt-3 text-base font-bold text-[#0A0A0A]">
              {detailTask.title}
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-neutral-600">
              {detailTask.description || "No additional notes provided."}
            </p>

            <div className="mt-4 space-y-2 rounded-xl bg-gabay-canvas p-3.5 text-xs">
              <div className="flex justify-between gap-2">
                <span className="text-neutral-500">Assignee</span>
                <span className="text-right font-semibold text-[#0A0A0A]">
                  {detailTask.assigned_to_name || "Unassigned"}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-neutral-500">Week</span>
                <span className="font-semibold text-[#0A0A0A]">
                  Week {detailTask.week_number}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-neutral-500">Due Date</span>
                <span className="font-semibold text-[#0A0A0A]">
                  {detailTask.due_date || "Not set"}
                </span>
              </div>
              {detailTask.milestone_title && (
                <div className="flex justify-between gap-2">
                  <span className="text-neutral-500">Milestone</span>
                  <span className="truncate font-semibold text-[#0A0A0A]">
                    {detailTask.milestone_title}
                  </span>
                </div>
              )}
            </div>

            <div className="mt-4 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setDetailTaskId(null)}
                className="gabay-btn-light text-xs"
              >
                Close
              </button>
              {detailTask.status === "done" ? (
                <button
                  type="button"
                  onClick={() => {
                    void handleReopenTask(detailTask);
                    setDetailTaskId(null);
                  }}
                  className="gabay-btn-dark text-xs"
                >
                  Reopen Task
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => openCompleteValidation(detailTask)}
                  className="gabay-btn-dark text-xs"
                >
                  Validate &amp; Mark Completed
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Task Completion Validation Modal */}
      {validatingTask && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-panel border border-gabay-border bg-white p-6 shadow-card-md">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2">
                <AlertTriangle className="h-5 w-5 text-gabay-status-pending" />
                <h3 className="text-base font-bold text-[#0A0A0A]">
                  Confirm Task Completion
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setValidatingTask(null)}
                className="rounded-lg p-1 text-neutral-400 hover:bg-gabay-card-muted hover:text-black"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="mt-2 text-xs text-neutral-600">
              Please verify that all deliverable requirements are complete before
              marking this task finished:
            </p>

            <div className="mt-3 rounded-xl border border-gabay-border bg-gabay-canvas p-3 text-xs">
              <p className="font-bold text-[#0A0A0A]">{validatingTask.title}</p>
              {validatingTask.description && (
                <p className="mt-1 text-neutral-600">
                  {validatingTask.description}
                </p>
              )}
              <p className="mt-1 text-[11px] text-neutral-500">
                Assignees: {validatingTask.assigned_to_name || "Unassigned"}
              </p>
            </div>

            <form onSubmit={handleConfirmComplete} className="mt-4 space-y-3">
              <div>
                <label className="text-xs font-semibold text-neutral-700">
                  Verification Note (Optional)
                </label>
                <input
                  value={completionNote}
                  onChange={(e) => setCompletionNote(e.target.value)}
                  placeholder="e.g. Uploaded final file and checked citations"
                  className="gabay-input mt-1 text-xs"
                />
              </div>

              <label className="flex cursor-pointer items-start gap-2 rounded-lg border border-gabay-border bg-gabay-canvas p-3 text-xs">
                <input
                  type="checkbox"
                  required
                  checked={confirmChecked}
                  onChange={(e) => setConfirmChecked(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded accent-gabay-status-verified"
                />
                <span className="font-medium text-neutral-800">
                  I have verified this task is complete and ready to move to
                  Finished Tasks.
                </span>
              </label>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setValidatingTask(null)}
                  className="gabay-btn-light text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!confirmChecked}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-gabay-status-verified px-4 py-2 text-xs font-semibold text-white shadow-btn-sm transition hover:bg-emerald-800 disabled:opacity-50"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Confirm Completed
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AppShell>
  );
}
