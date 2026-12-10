"use client";

import { FormEvent, useEffect, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useAuth } from "@/hooks/useAuth";
import { api } from "@/lib/api";
import {
  getPreviewGroup,
  PREVIEW_MILESTONES,
  PREVIEW_TASKS,
} from "@/lib/preview-data";
import type { GroupDetail, Milestone, TaskStatus, WeeklyTask } from "@/lib/types";

const COLUMNS: { key: TaskStatus; label: string }[] = [
  { key: "todo", label: "To do" },
  { key: "in_progress", label: "In progress" },
  { key: "for_review", label: "In review" },
  { key: "done", label: "Completed" },
];

function initials(name?: string | null): string {
  if (!name) return "?";
  const parts = name.trim().split(/\s+/);
  return parts.length >= 2
    ? `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
    : name.slice(0, 2).toUpperCase();
}

export default function StudentWeeklyTasksPage() {
  const { groups, isPreviewMode, previewProgram } = useAuth();
  const groupId = groups[0]?.id;

  const [group, setGroup] = useState<GroupDetail>(() =>
    getPreviewGroup(previewProgram)
  );
  const [milestones, setMilestones] = useState<Milestone[]>(PREVIEW_MILESTONES);
  const [tasks, setTasks] = useState<WeeklyTask[]>(PREVIEW_TASKS);
  const [selectedWeek, setSelectedWeek] = useState<number>(6);
  const [showAdd, setShowAdd] = useState(false);

  // Add Task Form State
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [assignedTo, setAssignedTo] = useState("");
  const [milestoneId, setMilestoneId] = useState("");
  const [dueDate, setDueDate] = useState("2026-11-01");
  const [status, setStatus] = useState<TaskStatus>("todo");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (isPreviewMode || !groupId) {
      setGroup(getPreviewGroup(previewProgram));
      return;
    }
    Promise.all([
      api.getGroup(groupId),
      api.listMilestones(groupId),
      api.listTasks(groupId),
    ])
      .then(([g, ms, ts]) => {
        setGroup(g);
        setMilestones(ms);
        setTasks(ts);
      })
      .catch(() => {});
  }, [groupId, isPreviewMode, previewProgram]);

  const filteredTasks = tasks.filter((t) => t.week_number === selectedWeek);

  const handleAddTask = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    try {
      if (!isPreviewMode && groupId) {
        const created = await api.createTask(groupId, {
          title: title.trim(),
          description: description.trim() || undefined,
          week_number: selectedWeek,
          milestone_id: milestoneId || null,
          assigned_to: assignedTo || null,
          due_date: dueDate || null,
          status,
        });
        setTasks((prev) => [...prev, created]);
      } else {
        const assignee = group.members.find((m) => m.student_id === assignedTo);
        const ms = milestones.find((m) => m.id === milestoneId);
        const newTask: WeeklyTask = {
          id: `t-${Date.now()}`,
          group_id: group.id,
          milestone_id: milestoneId || null,
          milestone_title: ms?.title ?? null,
          term: group.current_term,
          week_number: selectedWeek,
          title: title.trim(),
          description: description.trim() || null,
          assigned_to: assignedTo || null,
          assigned_to_name: assignee?.full_name ?? "Maria Reyes",
          status,
          due_date: dueDate || null,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        };
        setTasks((prev) => [...prev, newTask]);
      }
      setTitle("");
      setDescription("");
      setShowAdd(false);
    } finally {
      setSaving(false);
    }
  };

  const handleMoveStatus = async (taskId: string, nextStatus: TaskStatus) => {
    setTasks((prev) =>
      prev.map((t) => (t.id === taskId ? { ...t, status: nextStatus } : t))
    );
    if (!isPreviewMode && groupId) {
      await api.updateTask(groupId, taskId, { status: nextStatus }).catch(() => {});
    }
  };

  const handleDeleteTask = async (taskId: string) => {
    setTasks((prev) => prev.filter((t) => t.id !== taskId));
    if (!isPreviewMode && groupId) {
      await api.deleteTask(groupId, taskId).catch(() => {});
    }
  };

  return (
    <AppShell breadcrumb="Weekly Tasks" title="Weekly Tasks">
      {/* Sub-header matching Figma Weekly Tasks (Methodology-Independent: Week # instead of Sprint) */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="text-[15px] font-bold text-[#0A0A0A]">
            Week {selectedWeek} · Oct 26 – Nov 1
          </h2>
          <select
            value={selectedWeek}
            onChange={(e) => setSelectedWeek(Number(e.target.value))}
            className="rounded-lg border border-gabay-border bg-gabay-card-muted px-3 py-1.5 text-xs font-semibold text-neutral-700"
          >
            {[4, 5, 6, 7, 8].map((w) => (
              <option key={w} value={w}>
                Week {w}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={() => setShowAdd((v) => !v)}
          className="gabay-btn-dark px-5 py-2.5 text-xs"
        >
          <Plus className="h-3.5 w-3.5" />
          Add Task
        </button>
      </div>

      {/* Add Weekly Deliverable Form */}
      {showAdd && (
        <form
          onSubmit={handleAddTask}
          className="gabay-card mb-6 grid gap-3 p-5 sm:grid-cols-12"
        >
          <div className="sm:col-span-5">
            <label className="text-xs font-semibold text-neutral-700">
              Deliverable Title
            </label>
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Draft Chapter 3 testing protocol"
              className="gabay-input mt-1"
            />
          </div>
          <div className="sm:col-span-3">
            <label className="text-xs font-semibold text-neutral-700">
              Assignee
            </label>
            <select
              value={assignedTo}
              onChange={(e) => setAssignedTo(e.target.value)}
              className="gabay-input mt-1"
            >
              <option value="">Maria Reyes</option>
              {group.members.map((m) => (
                <option key={m.student_id} value={m.student_id}>
                  {m.full_name}
                </option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="text-xs font-semibold text-neutral-700">
              Column
            </label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as TaskStatus)}
              className="gabay-input mt-1"
            >
              {COLUMNS.map((c) => (
                <option key={c.key} value={c.key}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="text-xs font-semibold text-neutral-700">
              Due Date
            </label>
            <input
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="gabay-input mt-1"
            />
          </div>
          <div className="sm:col-span-6">
            <input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Optional acceptance notes or manuscript section reference"
              className="gabay-input"
            />
          </div>
          <div className="sm:col-span-4">
            <select
              value={milestoneId}
              onChange={(e) => setMilestoneId(e.target.value)}
              className="gabay-input"
            >
              <option value="">Link to Gantt Milestone (optional)</option>
              {milestones.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.title}
                </option>
              ))}
            </select>
          </div>
          <div className="flex items-center justify-end gap-2 sm:col-span-2">
            <button
              type="button"
              onClick={() => setShowAdd(false)}
              className="gabay-btn-light text-xs"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="gabay-btn-cobalt text-xs"
            >
              Save
            </button>
          </div>
        </form>
      )}

      {/* 4-Column Weekly Kanban Board (Exact Figma Weekly Tasks Layout) */}
      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-4">
        {COLUMNS.map((col) => {
          const colTasks = filteredTasks.filter((t) => t.status === col.key);
          return (
            <div key={col.key} className="flex flex-col gap-3">
              {/* Elevated Soft-Gray Column Header matching Figma */}
              <div className="flex items-center justify-between rounded-lg border border-gabay-border bg-[#F5F5F7] px-4 py-2.5 shadow-kanban-hdr">
                <span className="text-sm font-bold text-[#0A0A0A]">
                  {col.label}
                </span>
                <span className="rounded-full bg-white px-2 py-0.5 text-[11px] font-bold text-neutral-600 border border-gabay-border">
                  {colTasks.length}
                </span>
              </div>

              {/* Stacked Task Cards */}
              <div className="space-y-3">
                {colTasks.length === 0 ? (
                  <div className="rounded-card border border-dashed border-gabay-border bg-gabay-canvas/60 px-4 py-8 text-center text-xs text-neutral-400">
                    No deliverables in {col.label.toLowerCase()}
                  </div>
                ) : (
                  colTasks.map((task) => (
                    <article
                      key={task.id}
                      className="group rounded-card border border-gabay-border bg-white p-4 shadow-card transition hover:border-neutral-300"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="text-[13px] font-semibold leading-snug text-[#0A0A0A]">
                          {task.title}
                        </h3>
                        <button
                          type="button"
                          onClick={() => void handleDeleteTask(task.id)}
                          className="opacity-0 transition group-hover:opacity-100 text-neutral-400 hover:text-gabay-status-returned"
                          title="Delete task"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      {task.description && (
                        <p className="mt-1.5 line-clamp-2 text-xs text-neutral-500">
                          {task.description}
                        </p>
                      )}

                      {task.milestone_title && (
                        <p className="mt-2 truncate rounded bg-gabay-canvas px-2 py-0.5 text-[10px] font-medium text-neutral-600">
                          {task.milestone_title}
                        </p>
                      )}

                      {/* Card Footer: Status selector + Assignee Circle Avatar (Bottom-right per Figma) */}
                      <div className="mt-4 flex items-center justify-between gap-2">
                        <select
                          value={task.status}
                          onChange={(e) =>
                            void handleMoveStatus(
                              task.id,
                              e.target.value as TaskStatus
                            )
                          }
                          aria-label="Move task column"
                          className="rounded border border-gabay-border bg-gabay-canvas px-2 py-1 text-[11px] font-medium text-neutral-700"
                        >
                          {COLUMNS.map((c) => (
                            <option key={c.key} value={c.key}>
                              {c.label}
                            </option>
                          ))}
                        </select>

                        <div className="flex items-center gap-2">
                          {task.due_date && (
                            <span className="text-[10px] text-neutral-400">
                              {task.due_date.slice(5)}
                            </span>
                          )}
                          <div
                            title={task.assigned_to_name || "Unassigned"}
                            className="flex h-7 w-7 items-center justify-center rounded-full bg-[#8E939D] text-[10px] font-bold text-white"
                          >
                            {initials(task.assigned_to_name)}
                          </div>
                        </div>
                      </div>
                    </article>
                  ))
                )}
              </div>
            </div>
          );
        })}
      </div>
    </AppShell>
  );
}
