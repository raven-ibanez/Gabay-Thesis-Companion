"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, CheckCircle2, Circle } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { StatusBadge } from "@/components/StatusBadge";
import { useAuth } from "@/hooks/useAuth";
import { api } from "@/lib/api";
import { PREVIEW_TASKS } from "@/lib/preview-data";
import type { TaskStatus, WeeklyTask } from "@/lib/types";

export default function StudentMyTasksPage() {
  const { user, groups, isPreviewMode } = useAuth();
  const groupId = groups[0]?.id;

  const [tasks, setTasks] = useState<WeeklyTask[]>(PREVIEW_TASKS);
  const [selectedTask, setSelectedTask] = useState<WeeklyTask | null>(
    PREVIEW_TASKS[0]
  );

  useEffect(() => {
    if (isPreviewMode || !groupId) return;
    api
      .listTasks(groupId)
      .then((rows) => {
        if (rows.length > 0) {
          setTasks(rows);
          setSelectedTask(rows[0]);
        }
      })
      .catch(() => {});
  }, [groupId, isPreviewMode]);

  const myTasks = tasks.filter(
    (t) => !user || t.assigned_to === user.id || t.assigned_to_name === user.full_name
  );
  const dueSoon = myTasks.filter((t) => t.status !== "done");

  const handleToggleDone = async (task: WeeklyTask) => {
    const nextStatus: TaskStatus = task.status === "done" ? "in_progress" : "done";
    setTasks((prev) =>
      prev.map((t) => (t.id === task.id ? { ...t, status: nextStatus } : t))
    );
    setSelectedTask((curr) =>
      curr?.id === task.id ? { ...curr, status: nextStatus } : curr
    );
    if (!isPreviewMode && groupId) {
      await api.updateTask(groupId, task.id, { status: nextStatus }).catch(() => {});
    }
  };

  return (
    <AppShell breadcrumb="My Tasks" title="My Task">
      {/* Row 1: 4 Stat Cards (Matches Figma student-my task) */}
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
          <p className="text-xs font-medium text-neutral-500">In Progress / Review</p>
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
            {myTasks.filter((t) => t.status === "done").length}
          </p>
        </div>
      </section>

      {/* Row 2: 2-Column Split (Left Stack + Right Detail Panel — Matches Figma student-my task) */}
      <div className="mt-6 grid gap-5 lg:grid-cols-12">
        <div className="space-y-5 lg:col-span-8">
          <section className="gabay-card p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-[#0A0A0A]">
                Priority Deliverables This Week
              </h2>
              <Link
                href="/student/weekly-tasks"
                className="inline-flex items-center gap-1 text-xs font-semibold text-gabay-link hover:underline"
              >
                Weekly Board <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>
            <div className="mt-3 divide-y divide-gabay-border">
              {dueSoon.map((task) => (
                <div
                  key={task.id}
                  onClick={() => setSelectedTask(task)}
                  className="flex cursor-pointer items-center justify-between gap-3 py-3 transition hover:bg-gabay-canvas px-2 rounded-lg"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        void handleToggleDone(task);
                      }}
                      className="text-neutral-400 hover:text-gabay-status-verified"
                    >
                      <Circle className="h-4 w-4" />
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
              ))}
            </div>
          </section>

          <section className="gabay-card p-5">
            <h2 className="text-sm font-bold text-[#0A0A0A]">
              All Group Deliverables
            </h2>
            <div className="mt-3 divide-y divide-gabay-border">
              {tasks.map((task) => (
                <div
                  key={task.id}
                  onClick={() => setSelectedTask(task)}
                  className="flex cursor-pointer items-center justify-between gap-3 py-2.5 px-2 rounded-lg hover:bg-gabay-canvas"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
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
                        {task.assigned_to_name} · Week {task.week_number}
                      </p>
                    </div>
                  </div>
                  <StatusBadge status={task.status} variant="text" />
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* Right Tall Task Inspector Card */}
        <aside className="gabay-card p-5 lg:col-span-4">
          <h2 className="text-sm font-bold text-[#0A0A0A]">Task Details</h2>
          {selectedTask ? (
            <div className="mt-4 space-y-4 text-xs">
              <div>
                <StatusBadge status={selectedTask.status} />
                <h3 className="mt-2 text-base font-bold text-[#0A0A0A]">
                  {selectedTask.title}
                </h3>
                <p className="mt-1.5 leading-relaxed text-neutral-600">
                  {selectedTask.description || "No additional notes provided."}
                </p>
              </div>
              <div className="space-y-2 rounded-xl bg-gabay-canvas p-3.5">
                <div className="flex justify-between">
                  <span className="text-neutral-500">Assignee</span>
                  <span className="font-semibold text-[#0A0A0A]">
                    {selectedTask.assigned_to_name || "Unassigned"}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-neutral-500">Week</span>
                  <span className="font-semibold text-[#0A0A0A]">
                    Week {selectedTask.week_number}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-neutral-500">Due Date</span>
                  <span className="font-semibold text-[#0A0A0A]">
                    {selectedTask.due_date || "Not set"}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-neutral-500">Milestone</span>
                  <span className="max-w-[160px] truncate font-semibold text-[#0A0A0A]">
                    {selectedTask.milestone_title || "Unlinked"}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => void handleToggleDone(selectedTask)}
                className="gabay-btn-dark w-full text-xs"
              >
                {selectedTask.status === "done"
                  ? "Reopen Task"
                  : "Mark Completed"}
              </button>
            </div>
          ) : (
            <p className="mt-4 text-xs text-neutral-500">
              Select a task to inspect details.
            </p>
          )}
        </aside>
      </div>
    </AppShell>
  );
}
