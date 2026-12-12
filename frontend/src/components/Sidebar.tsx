"use client";

import { FormEvent, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ChevronDown, ChevronRight, Plus, X } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { usePortalStore } from "@/lib/portal-store";
import type { RoleName, WeeklyTask } from "@/lib/types";

export interface NavSection {
  title?: string;
  items: { label: string; href: string }[];
}

const ROLE_NAV: Record<RoleName, NavSection[]> = {
  student: [
    {
      items: [
        { label: "Dashboard", href: "/student/dashboard" },
        { label: "My Tasks", href: "/student/my-tasks" },
        { label: "Schedules", href: "/student/schedules" },
      ],
    },
    {
      title: "DOCUMENTATION",
      items: [
        { label: "ACF Tracker", href: "/student/acf-tracker" },
        { label: "Manuscript Evaluator", href: "/student/manuscript-evaluator" },
        { label: "Gantt Chart", href: "/student/gantt-chart" },
      ],
    },
    {
      title: "WORKSPACE",
      items: [{ label: "Weekly Tasks", href: "/student/weekly-tasks" }],
    },
  ],
  adviser: [
    {
      items: [
        { label: "Dashboard", href: "/adviser/dashboard" },
        { label: "My Advisees", href: "/adviser/advisees" },
        { label: "ACF Verification", href: "/adviser/acf-verification" },
        { label: "Schedules", href: "/adviser/schedules" },
      ],
    },
  ],
  coordinator: [
    {
      items: [
        { label: "Dashboard", href: "/coordinator/dashboard" },
        { label: "Groups", href: "/coordinator/groups" },
        { label: "ACF Submissions", href: "/coordinator/acf-submissions" },
        { label: "Research Standards", href: "/coordinator/research-standards" },
        { label: "Schedules", href: "/coordinator/schedules" },
      ],
    },
  ],
};

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  }
  return name.slice(0, 2).toUpperCase();
}

interface SidebarProps {
  mobileOpen?: boolean;
  onCloseMobile?: () => void;
}

export function Sidebar({ mobileOpen = false, onCloseMobile }: SidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, groups } = useAuth();
  const { groupsCatalog, customWeeks, addSharedTask, pushNotification } =
    usePortalStore();

  const [openSections, setOpenSections] = useState<Record<string, boolean>>({
    "BSCS-4A": true,
    "BSIT-4A": true,
    "BSCS-4B": true,
  });

  // Adviser Post-Consultation Add Task Modal
  const [adviserTaskModal, setAdviserTaskModal] = useState(false);
  const adviserGroups = useMemo(() => {
    if (!user || user.role !== "adviser") return [];
    const matching = groupsCatalog.filter(
      (g) => g.adviser_id === user.id || g.adviser_name === user.full_name
    );
    return matching.length > 0 ? matching : groupsCatalog.slice(0, 3);
  }, [groupsCatalog, user]);

  const [taskGroupId, setTaskGroupId] = useState("");
  const [taskTitle, setTaskTitle] = useState("");
  const [taskNotes, setTaskNotes] = useState("");
  const [taskWeek, setTaskWeek] = useState<number>(6);
  const [taskDueDate, setTaskDueDate] = useState("2026-11-05");
  const [taskAssigneeIds, setTaskAssigneeIds] = useState<string[]>([]);

  const groupedBySection = useMemo(() => {
    const map = new Map<string, typeof adviserGroups>();
    for (const g of adviserGroups) {
      const sec = g.section || `${g.program}-4A`;
      const existing = map.get(sec) ?? [];
      existing.push(g);
      map.set(sec, existing);
    }
    return Array.from(map.entries());
  }, [adviserGroups]);

  if (!user) return null;

  const sections = ROLE_NAV[user.role];
  const primaryGroupCode =
    groups[0]?.group_code?.split("·")[0]?.trim() || "Group 1";
  const subtitle =
    user.role === "student"
      ? `Student · ${primaryGroupCode}`
      : user.role === "adviser"
      ? "Faculty Adviser"
      : "Program Coordinator";

  const selectedAdviserGroup =
    adviserGroups.find((g) => g.id === taskGroupId) ?? adviserGroups[0];

  const handleQuickAddClick = () => {
    onCloseMobile?.();
    if (user.role === "student") {
      router.push("/student/weekly-tasks?new=1");
      return;
    }
    if (user.role === "adviser") {
      const firstGrp = adviserGroups[0];
      setTaskGroupId(firstGrp?.id ?? "");
      setTaskAssigneeIds(
        firstGrp?.members[0] ? [firstGrp.members[0].student_id] : []
      );
      setTaskTitle("");
      setTaskNotes("");
      setAdviserTaskModal(true);
      return;
    }
    router.push("/coordinator/groups");
  };

  const handleAdviserCreateTask = (e: FormEvent) => {
    e.preventDefault();
    if (!selectedAdviserGroup || !taskTitle.trim()) return;
    const members = selectedAdviserGroup.members.filter((m) =>
      taskAssigneeIds.includes(m.student_id)
    );
    const assignees = members.map((m) => ({
      id: m.student_id,
      full_name: m.full_name,
    }));
    const newTask: WeeklyTask = {
      id: `t-adv-${Date.now()}`,
      group_id: selectedAdviserGroup.id,
      term: selectedAdviserGroup.current_term,
      week_number: taskWeek,
      title: taskTitle.trim(),
      description: taskNotes.trim() || "Assigned after adviser consultation.",
      assigned_to: assignees[0]?.id ?? null,
      assigned_to_name:
        assignees.length > 0
          ? assignees.map((a) => a.full_name).join(", ")
          : "All Group Members",
      assignees,
      status: "todo",
      due_date: taskDueDate || null,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    addSharedTask(newTask);
    pushNotification({
      title: `Post-Consultation Task: ${newTask.title}`,
      message: `${user.full_name} assigned a Week ${taskWeek} task to ${selectedAdviserGroup.group_code}`,
      targetRoles: ["student"],
      color: "#26C2F0",
    });
    setAdviserTaskModal(false);
  };

  const sidebarBody = (
    <div className="flex h-full w-[224px] flex-col bg-gabay-black px-4 py-6 text-white">
      {/* Brand Header */}
      <div className="flex items-center justify-between px-1.5">
        <Link
          href={sections[0].items[0].href}
          className="text-[20px] font-bold tracking-tight text-white"
        >
          Gabay
        </Link>
        {onCloseMobile && (
          <button
            type="button"
            onClick={onCloseMobile}
            className="rounded-lg p-1 text-neutral-400 hover:text-white md:hidden"
            aria-label="Close navigation"
          >
            <X className="h-5 w-5" />
          </button>
        )}
      </div>

      {/* Quick Action Button (+ Add Task) */}
      {user.role !== "coordinator" && (
        <button
          type="button"
          onClick={handleQuickAddClick}
          className="mt-5 flex w-full items-center justify-center gap-1.5 rounded-lg border border-gabay-sidebar-border bg-gabay-sidebar-btn px-3 py-2.5 text-xs font-semibold text-white transition hover:border-neutral-600 hover:bg-[#222226]"
        >
          <Plus className="h-3.5 w-3.5" />
          Add Task
        </button>
      )}

      {/* Navigation Sections */}
      <nav className="mt-6 flex-1 space-y-5 overflow-y-auto pr-0.5">
        {sections.map((section, sIdx) => (
          <div key={section.title ?? `sec-${sIdx}`}>
            {section.title && (
              <p className="mb-2 px-2.5 text-[10px] font-semibold uppercase tracking-wider text-gabay-sidebar-section">
                {section.title}
              </p>
            )}
            <ul className="space-y-1">
              {section.items.map((item) => {
                const isActive =
                  pathname === item.href ||
                  pathname.startsWith(`${item.href}/`);
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      onClick={onCloseMobile}
                      className={`block rounded-full px-3.5 py-2 text-[13px] transition ${
                        isActive
                          ? "bg-gabay-cyan font-semibold text-white shadow-sm"
                          : "font-normal text-gabay-sidebar-muted hover:bg-white/5 hover:text-white"
                      }`}
                    >
                      {item.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}

        {/* Adviser Group Separator: Collapsible Section Dropdowns */}
        {user.role === "adviser" && groupedBySection.length > 0 && (
          <div className="border-t border-white/10 pt-4">
            <p className="mb-2 px-2.5 text-[10px] font-semibold uppercase tracking-wider text-gabay-sidebar-section">
              Groups by Section
            </p>
            <div className="space-y-1.5">
              {groupedBySection.map(([sectionName, sectionGroups]) => {
                const expanded = openSections[sectionName] ?? false;
                return (
                  <div key={sectionName}>
                    <button
                      type="button"
                      onClick={() =>
                        setOpenSections((prev) => ({
                          ...prev,
                          [sectionName]: !expanded,
                        }))
                      }
                      className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs font-semibold text-neutral-300 transition hover:bg-white/5 hover:text-white"
                    >
                      <span>{sectionName}</span>
                      {expanded ? (
                        <ChevronDown className="h-3.5 w-3.5 text-neutral-400" />
                      ) : (
                        <ChevronRight className="h-3.5 w-3.5 text-neutral-400" />
                      )}
                    </button>
                    {expanded && (
                      <ul className="mt-1 space-y-1 pl-3">
                        {sectionGroups.map((grp) => (
                          <li key={grp.id}>
                            <Link
                              href={`/adviser/advisees?group=${grp.id}`}
                              onClick={onCloseMobile}
                              className="block truncate rounded-lg px-2.5 py-1.5 text-[12px] text-gabay-sidebar-muted transition hover:bg-white/5 hover:text-gabay-cyan"
                            >
                              {grp.group_code}
                            </Link>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </nav>

      {/* Bottom User Profile Block */}
      <div className="mt-4 flex items-center gap-3 border-t border-white/10 px-1 pt-4">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gabay-avatar text-xs font-bold text-white">
          {getInitials(user.full_name)}
        </div>
        <div className="min-w-0">
          <p className="truncate text-[13px] font-medium text-white">
            {user.full_name}
          </p>
          <p className="truncate text-[11px] text-gabay-sidebar-section">
            {subtitle}
          </p>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden shrink-0 md:block">{sidebarBody}</aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div
            className="fixed inset-0 bg-black/50"
            onClick={onCloseMobile}
          />
          <div className="relative z-10 h-full">{sidebarBody}</div>
        </div>
      )}

      {/* Adviser Post-Consultation Add Task Modal */}
      {adviserTaskModal && user.role === "adviser" && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-lg rounded-panel border border-gabay-border bg-white p-6 shadow-card-md">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-[#0A0A0A]">
                  Assign Post-Consultation Task
                </h3>
                <p className="text-xs text-neutral-500">
                  Add a follow-up deliverable for a student group after consultation
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAdviserTaskModal(false)}
                className="rounded-lg p-1 text-neutral-400 hover:bg-gabay-card-muted hover:text-black"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleAdviserCreateTask} className="mt-4 space-y-3.5">
              <div>
                <label className="text-xs font-semibold text-neutral-700">
                  Advisee Group
                </label>
                <select
                  value={selectedAdviserGroup?.id ?? ""}
                  onChange={(e) => {
                    const next = adviserGroups.find(
                      (g) => g.id === e.target.value
                    );
                    setTaskGroupId(e.target.value);
                    setTaskAssigneeIds(
                      next?.members[0] ? [next.members[0].student_id] : []
                    );
                  }}
                  className="gabay-input mt-1 text-xs"
                >
                  {adviserGroups.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.group_code} ({g.section || g.program})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-xs font-semibold text-neutral-700">
                  Task Title
                </label>
                <input
                  required
                  value={taskTitle}
                  onChange={(e) => setTaskTitle(e.target.value)}
                  placeholder="e.g. Revise Chapter 2 thematic matrix after consultation"
                  className="gabay-input mt-1 text-xs"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="text-xs font-semibold text-neutral-700">
                    Target Week
                  </label>
                  <select
                    value={taskWeek}
                    onChange={(e) => setTaskWeek(Number(e.target.value))}
                    className="gabay-input mt-1 text-xs"
                  >
                    {customWeeks.map((w) => (
                      <option key={w.weekNumber} value={w.weekNumber}>
                        {w.label}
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
                    value={taskDueDate}
                    onChange={(e) => setTaskDueDate(e.target.value)}
                    className="gabay-input mt-1 text-xs"
                  />
                </div>
              </div>

              {selectedAdviserGroup && selectedAdviserGroup.members.length > 0 && (
                <div>
                  <label className="text-xs font-semibold text-neutral-700">
                    Assign to Student(s)
                  </label>
                  <div className="mt-1.5 flex flex-wrap gap-2">
                    {selectedAdviserGroup.members.map((m) => {
                      const checked = taskAssigneeIds.includes(m.student_id);
                      return (
                        <label
                          key={m.student_id}
                          className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${
                            checked
                              ? "border-gabay-black bg-gabay-black text-white"
                              : "border-gabay-border bg-gabay-canvas text-neutral-700"
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              setTaskAssigneeIds((prev) =>
                                prev.includes(m.student_id)
                                  ? prev.filter((id) => id !== m.student_id)
                                  : [...prev, m.student_id]
                              )
                            }
                            className="sr-only"
                          />
                          {m.full_name}
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}

              <div>
                <label className="text-xs font-semibold text-neutral-700">
                  Consultation Instructions / Notes
                </label>
                <textarea
                  rows={2}
                  value={taskNotes}
                  onChange={(e) => setTaskNotes(e.target.value)}
                  placeholder="Notes discussed during consultation..."
                  className="gabay-input mt-1 text-xs"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setAdviserTaskModal(false)}
                  className="gabay-btn-light text-xs"
                >
                  Cancel
                </button>
                <button type="submit" className="gabay-btn-cobalt text-xs">
                  Assign Task &amp; Notify
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
