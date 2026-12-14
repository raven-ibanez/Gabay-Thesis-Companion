"use client";

import { FormEvent, useEffect, useState } from "react";
import { CalendarPlus, Plus, Trash2, Users, X } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useAuth } from "@/hooks/useAuth";
import { api } from "@/lib/api";
import { usePortalStore } from "@/lib/portal-store";
import { getPreviewGroup, PREVIEW_MILESTONES } from "@/lib/preview-data";
import type { GroupDetail, Milestone, TaskStatus, WeeklyTask } from "@/lib/types";

const COLUMNS: {
  key: TaskStatus;
  label: string;
  annotation: string;
  dotColor: string;
}[] = [
  {
    key: "todo",
    label: "To do",
    annotation: "Queued · Not started yet",
    dotColor: "#6B7280",
  },
  {
    key: "in_progress",
    label: "In progress",
    annotation: "Actively being worked on",
    dotColor: "#0EA5E9",
  },
  {
    key: "for_review",
    label: "In review",
    annotation: "Ready for peer or adviser check",
    dotColor: "#F59E0B",
  },
  {
    key: "done",
    label: "Completed",
    annotation: "Finished & verified",
    dotColor: "#157347",
  },
];

function initials(name?: string | null): string {
  if (!name) return "?";
  const parts = name.trim().split(/\s+/);
  return parts.length >= 2
    ? `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
    : name.slice(0, 2).toUpperCase();
}

function resolveAssignees(task: WeeklyTask): { id: string; full_name: string }[] {
  if (task.assignees && task.assignees.length > 0) return task.assignees;
  if (task.assigned_to_name) {
    return task.assigned_to_name
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean)
      .map((name, idx) => ({
        id: idx === 0 && task.assigned_to ? task.assigned_to : `name-${name}`,
        full_name: name,
      }));
  }
  return [];
}

export default function StudentWeeklyTasksPage() {
  const { user, groups, isPreviewMode, previewProgram } = useAuth();
  const {
    sharedTasks: tasks,
    setSharedTasks: setTasks,
    addSharedTask,
    updateSharedTask,
    deleteSharedTask,
    customWeeks,
    addCustomWeek,
    updateCustomWeek,
  } = usePortalStore();

  const groupId = groups[0]?.id;
  const effectiveProgram = user?.program ?? previewProgram;

  const [group, setGroup] = useState<GroupDetail>(() =>
    getPreviewGroup(effectiveProgram)
  );
  const [milestones, setMilestones] = useState<Milestone[]>(PREVIEW_MILESTONES);
  const [selectedWeek, setSelectedWeek] = useState<number>(6);
  const [showAddModal, setShowAddModal] = useState(false);
  const [showWeeksModal, setShowWeeksModal] = useState(false);
  const [assignPopoverTaskId, setAssignPopoverTaskId] = useState<string | null>(
    null
  );

  // Add Task Form State (Popup Modal)
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [selectedAssigneeIds, setSelectedAssigneeIds] = useState<string[]>(() =>
    group.members[0] ? [group.members[0].student_id] : []
  );
  const [milestoneId, setMilestoneId] = useState("");
  const [dueDate, setDueDate] = useState("2026-11-01");
  const [status, setStatus] = useState<TaskStatus>("todo");
  const [saving, setSaving] = useState(false);

  // Customize Weeks Modal State
  const [newWeekNum, setNewWeekNum] = useState<number>(
    () => (customWeeks[customWeeks.length - 1]?.weekNumber ?? 8) + 1
  );
  const [newWeekLabel, setNewWeekLabel] = useState("");

  useEffect(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      if (params.get("new") === "1") {
        setShowAddModal(true);
      }
    }
  }, []);

  useEffect(() => {
    if (isPreviewMode || !groupId) {
      setGroup(getPreviewGroup(effectiveProgram));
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
        if (ts.length > 0) setTasks(ts);
      })
      .catch(() => {});
  }, [groupId, isPreviewMode, effectiveProgram, setTasks]);

  const currentWeekObj =
    customWeeks.find((w) => w.weekNumber === selectedWeek) ??
    customWeeks[0] ?? { weekNumber: selectedWeek, label: `Week ${selectedWeek}` };

  const filteredTasks = tasks.filter((t) => t.week_number === selectedWeek);

  const toggleFormAssignee = (studentId: string) => {
    setSelectedAssigneeIds((prev) =>
      prev.includes(studentId)
        ? prev.filter((id) => id !== studentId)
        : [...prev, studentId]
    );
  };

  const toggleTaskAssignee = async (
    task: WeeklyTask,
    member: { student_id: string; full_name: string }
  ) => {
    const current = resolveAssignees(task);
    const exists = current.some(
      (a) => a.id === member.student_id || a.full_name === member.full_name
    );
    const updated = exists
      ? current.filter(
          (a) => a.id !== member.student_id && a.full_name !== member.full_name
        )
      : [...current, { id: member.student_id, full_name: member.full_name }];

    const primaryId = updated[0]?.id ?? null;
    const joinedNames =
      updated.length > 0 ? updated.map((a) => a.full_name).join(", ") : null;

    updateSharedTask(task.id, {
      assignees: updated,
      assigned_to: primaryId,
      assigned_to_name: joinedNames,
    });

    if (!isPreviewMode && groupId) {
      await api
        .updateTask(groupId, task.id, { assigned_to: primaryId })
        .catch(() => {});
    }
  };

  const handleAddTask = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    try {
      const assignedMembers = group.members.filter((m) =>
        selectedAssigneeIds.includes(m.student_id)
      );
      const assignees = assignedMembers.map((m) => ({
        id: m.student_id,
        full_name: m.full_name,
      }));
      const primaryAssigneeId = assignees[0]?.id ?? null;
      const joinedNames =
        assignees.length > 0
          ? assignees.map((a) => a.full_name).join(", ")
          : null;

      if (!isPreviewMode && groupId) {
        const created = await api.createTask(groupId, {
          title: title.trim(),
          description: description.trim() || undefined,
          week_number: selectedWeek,
          milestone_id: milestoneId || null,
          assigned_to: primaryAssigneeId,
          due_date: dueDate || null,
          status,
        });
        addSharedTask({
          ...created,
          assignees,
          assigned_to_name: joinedNames,
        });
      } else {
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
          assigned_to: primaryAssigneeId,
          assigned_to_name: joinedNames ?? "Unassigned",
          assignees,
          status,
          due_date: dueDate || null,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        };
        addSharedTask(newTask);
      }
      setTitle("");
      setDescription("");
      setShowAddModal(false);
    } finally {
      setSaving(false);
    }
  };

  const handleMoveStatus = async (taskId: string, nextStatus: TaskStatus) => {
    updateSharedTask(taskId, {
      status: nextStatus,
      completed_at: nextStatus === "done" ? new Date().toISOString() : null,
    });
    if (!isPreviewMode && groupId) {
      await api.updateTask(groupId, taskId, { status: nextStatus }).catch(() => {});
    }
  };

  const handleDeleteTask = async (taskId: string) => {
    deleteSharedTask(taskId);
    if (!isPreviewMode && groupId) {
      await api.deleteTask(groupId, taskId).catch(() => {});
    }
  };

  const handleAddCustomWeek = (e: FormEvent) => {
    e.preventDefault();
    const label =
      newWeekLabel.trim() || `Week ${newWeekNum} · Custom Schedule`;
    addCustomWeek(newWeekNum, label);
    setSelectedWeek(newWeekNum);
    setNewWeekNum(newWeekNum + 1);
    setNewWeekLabel("");
  };

  return (
    <AppShell breadcrumb="Weekly Tasks" title="Weekly Tasks">
      {/* Sub-header with Customizable Weeks */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2.5">
          <h2 className="text-[15px] font-bold text-[#0A0A0A]">
            {currentWeekObj.label}
          </h2>
          <select
            value={selectedWeek}
            onChange={(e) => setSelectedWeek(Number(e.target.value))}
            className="rounded-lg border border-gabay-border bg-gabay-card-muted px-3 py-1.5 text-xs font-semibold text-neutral-700"
          >
            {customWeeks.map((w) => (
              <option key={w.weekNumber} value={w.weekNumber}>
                Week {w.weekNumber}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => setShowWeeksModal(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-gabay-border bg-white px-3 py-1.5 text-xs font-semibold text-neutral-700 hover:bg-gabay-card-muted"
          >
            <CalendarPlus className="h-3.5 w-3.5" />
            Customize Weeks
          </button>
        </div>

        <button
          type="button"
          onClick={() => setShowAddModal(true)}
          className="gabay-btn-dark px-5 py-2.5 text-xs"
        >
          <Plus className="h-3.5 w-3.5" />
          Add Task
        </button>
      </div>

      {/* 4-Column Weekly Kanban Board */}
      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-4">
        {COLUMNS.map((col) => {
          const colTasks = filteredTasks.filter((t) => t.status === col.key);
          return (
            <div key={col.key} className="flex flex-col gap-3">
              {/* Column Header + Status Annotation */}
              <div className="rounded-lg border border-gabay-border bg-[#F5F5F7] px-4 py-2.5 shadow-kanban-hdr">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span
                      style={{ backgroundColor: col.dotColor }}
                      className="h-2.5 w-2.5 rounded-full"
                    />
                    <span className="text-sm font-bold text-[#0A0A0A]">
                      {col.label}
                    </span>
                  </div>
                  <span className="rounded-full border border-gabay-border bg-white px-2 py-0.5 text-[11px] font-bold text-neutral-600">
                    {colTasks.length}
                  </span>
                </div>
                <p className="mt-1 text-[11px] font-medium text-neutral-500">
                  {col.annotation}
                </p>
              </div>

              {/* Stacked Task Cards */}
              <div className="space-y-3">
                {colTasks.length === 0 ? (
                  <div className="rounded-card border border-dashed border-gabay-border bg-gabay-canvas/60 px-4 py-8 text-center text-xs text-neutral-400">
                    No deliverables in {col.label.toLowerCase()}
                  </div>
                ) : (
                  colTasks.map((task) => {
                    const assignees = resolveAssignees(task);
                    const isPopoverOpen = assignPopoverTaskId === task.id;
                    return (
                      <article
                        key={task.id}
                        className="group relative rounded-card border border-gabay-border bg-white p-4 shadow-card transition hover:border-neutral-300"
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

                        {/* Card Footer */}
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

                          <div className="flex items-center gap-1.5">
                            {task.due_date && (
                              <span className="font-mono text-[10px] text-neutral-400">
                                {task.due_date.slice(5)}
                              </span>
                            )}
                            <button
                              type="button"
                              onClick={() =>
                                setAssignPopoverTaskId(
                                  isPopoverOpen ? null : task.id
                                )
                              }
                              title={
                                assignees.length > 0
                                  ? `Assigned: ${assignees.map((a) => a.full_name).join(", ")} (click to edit)`
                                  : "Assign members"
                              }
                              className="flex items-center -space-x-1.5 rounded-full py-0.5 pl-0.5 pr-1 hover:bg-gabay-card-muted"
                            >
                              {assignees.length === 0 ? (
                                <span className="flex h-7 w-7 items-center justify-center rounded-full border border-dashed border-neutral-300 bg-gabay-canvas text-neutral-500">
                                  <Users className="h-3.5 w-3.5" />
                                </span>
                              ) : (
                                assignees.map((person) => (
                                  <span
                                    key={person.id}
                                    className="flex h-7 w-7 items-center justify-center rounded-full border-2 border-white bg-[#6B7280] text-[10px] font-bold text-white"
                                  >
                                    {initials(person.full_name)}
                                  </span>
                                ))
                              )}
                            </button>
                          </div>
                        </div>

                        {isPopoverOpen && (
                          <div className="mt-3 rounded-lg border border-gabay-border bg-gabay-canvas p-2.5 text-xs">
                            <div className="mb-1.5 flex items-center justify-between">
                              <span className="text-[11px] font-bold text-neutral-700">
                                Assign members
                              </span>
                              <button
                                type="button"
                                onClick={() => setAssignPopoverTaskId(null)}
                                className="text-[11px] font-semibold text-gabay-link hover:underline"
                              >
                                Done
                              </button>
                            </div>
                            <div className="space-y-1">
                              {group.members.map((m) => {
                                const assigned = assignees.some(
                                  (a) =>
                                    a.id === m.student_id ||
                                    a.full_name === m.full_name
                                );
                                return (
                                  <label
                                    key={m.student_id}
                                    className="flex cursor-pointer items-center gap-2 rounded px-1.5 py-1 hover:bg-white"
                                  >
                                    <input
                                      type="checkbox"
                                      checked={assigned}
                                      onChange={() =>
                                        void toggleTaskAssignee(task, m)
                                      }
                                      className="h-3.5 w-3.5 rounded accent-gabay-black"
                                    />
                                    <span className="text-xs font-medium text-neutral-800">
                                      {m.full_name}
                                    </span>
                                  </label>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </article>
                    );
                  })
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Add Task Popup Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-xl rounded-panel border border-gabay-border bg-white p-6 shadow-card-md">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-[#0A0A0A]">
                  Add Weekly Task
                </h3>
                <p className="text-xs text-neutral-500">
                  {currentWeekObj.label}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="rounded-lg p-1 text-neutral-400 hover:bg-gabay-card-muted hover:text-black"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleAddTask} className="mt-4 space-y-3.5">
              <div>
                <label className="text-xs font-semibold text-neutral-700">
                  Deliverable Title
                </label>
                <input
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Draft Chapter 3 testing protocol"
                  className="gabay-input mt-1 text-xs"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="text-xs font-semibold text-neutral-700">
                    Column
                  </label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as TaskStatus)}
                    className="gabay-input mt-1 text-xs"
                  >
                    {COLUMNS.map((c) => (
                      <option key={c.key} value={c.key}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-xs font-semibold text-neutral-700">
                    Due Date
                  </label>
                  <input
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="gabay-input mt-1 text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-neutral-700">
                  Assign Members (select one or multiple people)
                </label>
                <div className="mt-1.5 flex flex-wrap gap-2">
                  {group.members.map((m) => {
                    const checked = selectedAssigneeIds.includes(m.student_id);
                    return (
                      <label
                        key={m.student_id}
                        className={`inline-flex cursor-pointer items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                          checked
                            ? "border-gabay-black bg-gabay-black text-white"
                            : "border-gabay-border bg-gabay-canvas text-neutral-700 hover:bg-neutral-200"
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleFormAssignee(m.student_id)}
                          className="sr-only"
                        />
                        <span className="flex h-5 w-5 items-center justify-center rounded-full bg-white/20 text-[10px] font-bold">
                          {initials(m.full_name)}
                        </span>
                        {m.full_name}
                      </label>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-neutral-700">
                  Linked Gantt Milestone (Optional)
                </label>
                <select
                  value={milestoneId}
                  onChange={(e) => setMilestoneId(e.target.value)}
                  className="gabay-input mt-1 text-xs"
                >
                  <option value="">None</option>
                  {milestones.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.title}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-xs font-semibold text-neutral-700">
                  Notes / Acceptance Criteria
                </label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Optional acceptance notes or manuscript section reference"
                  className="gabay-input mt-1 text-xs"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="gabay-btn-light text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="gabay-btn-cobalt text-xs"
                >
                  {saving ? "Saving..." : "Save Task"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Customize Weeks Popup Modal */}
      {showWeeksModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-lg rounded-panel border border-gabay-border bg-white p-6 shadow-card-md">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[#0A0A0A]">
                Customize Weeks
              </h3>
              <button
                type="button"
                onClick={() => setShowWeeksModal(false)}
                className="rounded-lg p-1 text-neutral-400 hover:bg-gabay-card-muted hover:text-black"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 max-h-56 space-y-2 overflow-y-auto pr-1">
              {customWeeks.map((w) => (
                <div
                  key={w.weekNumber}
                  className="flex items-center gap-2 rounded-lg border border-gabay-border bg-gabay-canvas p-2 text-xs"
                >
                  <span className="w-16 shrink-0 font-bold text-[#0A0A0A]">
                    Week {w.weekNumber}
                  </span>
                  <input
                    value={w.label}
                    onChange={(e) =>
                      updateCustomWeek(w.weekNumber, e.target.value)
                    }
                    className="gabay-input bg-white py-1.5 text-xs"
                  />
                </div>
              ))}
            </div>

            <form
              onSubmit={handleAddCustomWeek}
              className="mt-4 border-t border-gabay-border pt-4"
            >
              <p className="text-xs font-bold text-[#0A0A0A]">Add New Week</p>
              <div className="mt-2 grid gap-2 sm:grid-cols-12">
                <input
                  type="number"
                  min={1}
                  max={52}
                  required
                  value={newWeekNum}
                  onChange={(e) => setNewWeekNum(Number(e.target.value))}
                  className="gabay-input text-xs sm:col-span-3"
                  placeholder="Week #"
                />
                <input
                  value={newWeekLabel}
                  onChange={(e) => setNewWeekLabel(e.target.value)}
                  placeholder={`e.g. Week ${newWeekNum} · Nov 16 – Nov 22`}
                  className="gabay-input text-xs sm:col-span-6"
                />
                <button
                  type="submit"
                  className="gabay-btn-cobalt text-xs sm:col-span-3"
                >
                  Add Week
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AppShell>
  );
}
