"use client";

import { FormEvent, useMemo, useState } from "react";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  MapPin,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import {
  SCHEDULE_PRIORITY_COLORS,
  usePortalStore,
} from "@/lib/portal-store";
import type {
  RoleName,
  ScheduleAudience,
  ScheduleCalendarScope,
  ScheduleEventItem,
} from "@/lib/types";

interface SharedScheduleCalendarProps {
  viewerRole: RoleName;
}

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

function formatYmd(year: number, monthIndex: number, day: number): string {
  const m = String(monthIndex + 1).padStart(2, "0");
  const d = String(day).padStart(2, "0");
  return `${year}-${m}-${d}`;
}

function audienceLabel(audience: ScheduleAudience): string {
  switch (audience) {
    case "both":
      return "Adviser & Student";
    case "adviser":
      return "Adviser Only";
    case "student":
      return "Student Only";
    case "coordinator":
      return "Coordinator Only";
  }
}

export function SharedScheduleCalendar({
  viewerRole,
}: SharedScheduleCalendarProps) {
  const { schedules, addSchedule, updateSchedule, deleteSchedule } =
    usePortalStore();

  const isCoordinator = viewerRole === "coordinator";
  const canAddWeeklyConsultation = !isCoordinator;

  // Default to October 2026 where seeded thesis schedules live
  const [cursorDate, setCursorDate] = useState<Date>(
    () => new Date(2026, 9, 19)
  );
  const [viewMode, setViewMode] = useState<"month" | "week" | "agenda">(
    "month"
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [coordCalendarFilter, setCoordCalendarFilter] = useState<
    "ALL" | "adviser" | "student" | "BSCS" | "BSIT"
  >("ALL");

  // Detail modal / Add-Edit modal state
  const [activeEvent, setActiveEvent] = useState<ScheduleEventItem | null>(
    null
  );
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  // Form fields
  const [formTitle, setFormTitle] = useState("");
  const [formDescription, setFormDescription] = useState("");
  const [formDate, setFormDate] = useState("2026-10-19");
  const [formTime, setFormTime] = useState("10:00 AM – 11:00 AM");
  const [formLocation, setFormLocation] = useState("CCS Faculty Room 302");
  const [formColor, setFormColor] = useState<string>(
    SCHEDULE_PRIORITY_COLORS[0].hex
  );
  const [formPriorityLabel, setFormPriorityLabel] = useState<string>(
    SCHEDULE_PRIORITY_COLORS[0].label
  );
  const [formAudience, setFormAudience] = useState<ScheduleAudience>("both");
  const [formCalendarScope, setFormCalendarScope] =
    useState<ScheduleCalendarScope>("ALL");
  const [notice, setNotice] = useState<string | null>(null);

  const visibleSchedules = useMemo(() => {
    return schedules
      .filter((ev) => {
        // Role visibility
        if (!isCoordinator) {
          if (viewerRole === "adviser") {
            if (ev.audience !== "both" && ev.audience !== "adviser") {
              return false;
            }
          } else if (viewerRole === "student") {
            if (ev.audience !== "both" && ev.audience !== "student") {
              return false;
            }
          }
        } else {
          // Coordinator calendar filter
          if (coordCalendarFilter === "adviser") {
            if (ev.audience !== "both" && ev.audience !== "adviser") {
              return false;
            }
          } else if (coordCalendarFilter === "student") {
            if (ev.audience !== "both" && ev.audience !== "student") {
              return false;
            }
          } else if (
            coordCalendarFilter === "BSCS" ||
            coordCalendarFilter === "BSIT"
          ) {
            if (
              ev.calendarScope !== "ALL" &&
              ev.calendarScope !== coordCalendarFilter
            ) {
              return false;
            }
          }
        }

        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase();
          return (
            ev.title.toLowerCase().includes(q) ||
            ev.description.toLowerCase().includes(q) ||
            ev.location.toLowerCase().includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => a.date.localeCompare(b.date));
  }, [schedules, isCoordinator, viewerRole, coordCalendarFilter, searchQuery]);

  const year = cursorDate.getFullYear();
  const month = cursorDate.getMonth();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const firstDayOffset = new Date(year, month, 1).getDay();

  // Build 35 or 42 calendar cells for Month view
  const totalCells = Math.ceil((firstDayOffset + daysInMonth) / 7) * 7;
  const monthCells = Array.from({ length: totalCells }, (_, idx) => {
    const dayNum = idx - firstDayOffset + 1;
    if (dayNum < 1 || dayNum > daysInMonth) {
      return null;
    }
    const dateStr = formatYmd(year, month, dayNum);
    const events = visibleSchedules.filter((e) => e.date === dateStr);
    return { dayNum, dateStr, events };
  });

  // Week view dates centered on cursorDate
  const weekDays = useMemo(() => {
    const start = new Date(cursorDate);
    start.setDate(cursorDate.getDate() - cursorDate.getDay());
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      const ymd = formatYmd(d.getFullYear(), d.getMonth(), d.getDate());
      return {
        label: WEEKDAYS[i],
        dayNum: d.getDate(),
        monthShort: MONTH_NAMES[d.getMonth()].slice(0, 3),
        dateStr: ymd,
        events: visibleSchedules.filter((e) => e.date === ymd),
      };
    });
  }, [cursorDate, visibleSchedules]);

  const monthPrefix = `${year}-${String(month + 1).padStart(2, "0")}`;
  const agendaEvents = visibleSchedules.filter((e) =>
    e.date.startsWith(monthPrefix)
  );

  const handleStep = (dir: -1 | 1) => {
    const next = new Date(cursorDate);
    if (viewMode === "week") {
      next.setDate(cursorDate.getDate() + dir * 7);
    } else {
      next.setMonth(cursorDate.getMonth() + dir);
    }
    setCursorDate(next);
  };

  const openAddModal = (presetDate?: string) => {
    setEditingId(null);
    setFormTitle("");
    setFormDescription("");
    setFormDate(
      presetDate || formatYmd(cursorDate.getFullYear(), cursorDate.getMonth(), cursorDate.getDate())
    );
    setFormTime("10:00 AM – 11:00 AM");
    setFormLocation("CCS Faculty Room 302");
    setFormColor(
      isCoordinator ? SCHEDULE_PRIORITY_COLORS[0].hex : "#0EA5E9"
    );
    setFormPriorityLabel(
      isCoordinator ? SCHEDULE_PRIORITY_COLORS[0].label : "Weekly Consultation"
    );
    setFormAudience("both");
    setFormCalendarScope("ALL");
    setModalOpen(true);
  };

  const openEditModal = (ev: ScheduleEventItem) => {
    setEditingId(ev.id);
    setFormTitle(ev.title);
    setFormDescription(ev.description);
    setFormDate(ev.date);
    setFormTime(ev.time);
    setFormLocation(ev.location);
    setFormColor(ev.color);
    setFormPriorityLabel(ev.priorityLabel);
    setFormAudience(ev.audience);
    setFormCalendarScope(ev.calendarScope);
    setActiveEvent(null);
    setModalOpen(true);
  };

  const handleSubmitSchedule = (e: FormEvent) => {
    e.preventDefault();
    if (!formTitle.trim() || !formDate) return;

    if (editingId) {
      updateSchedule(editingId, {
        title: formTitle.trim(),
        description: formDescription.trim(),
        date: formDate,
        time: formTime.trim() || "TBD",
        location: formLocation.trim() || "Gabay Portal",
        color: formColor,
        priorityLabel: formPriorityLabel,
        audience: formAudience,
        calendarScope: formCalendarScope,
      });
      setNotice(
        `Updated "${formTitle.trim()}" — notified ${audienceLabel(formAudience)}.`
      );
    } else {
      addSchedule({
        title: formTitle.trim(),
        description: formDescription.trim(),
        date: formDate,
        time: formTime.trim() || "TBD",
        location: formLocation.trim() || "Gabay Portal",
        color: formColor,
        priorityLabel: formPriorityLabel,
        audience: formAudience,
        calendarScope: formCalendarScope,
        groupLabel:
          formCalendarScope === "ALL"
            ? audienceLabel(formAudience)
            : `${formCalendarScope} · ${audienceLabel(formAudience)}`,
        createdByRole: viewerRole,
      });
      setNotice(
        `Added "${formTitle.trim()}" — synced & notified ${audienceLabel(formAudience)}.`
      );
    }
    setModalOpen(false);
  };

  const handleDelete = (ev: ScheduleEventItem) => {
    deleteSchedule(ev.id);
    setActiveEvent(null);
    setNotice(
      `Removed "${ev.title}" — notified ${audienceLabel(ev.audience)}.`
    );
  };

  return (
    <div className="space-y-4">
      {notice && (
        <div className="flex items-center justify-between rounded-lg border border-gabay-cyan/40 bg-[#E0F7FE] px-4 py-2.5 text-xs font-medium text-[#0369A1]">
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

      {/* LMS-Style Calendar Shell */}
      <section className="rounded-panel border border-gabay-border bg-white shadow-card">
        {/* Top Calendar Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gabay-border px-5 py-4">
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setCursorDate(new Date(2026, 9, 19))}
              className="rounded-lg border border-gabay-border bg-gabay-card-muted px-3 py-1.5 text-xs font-semibold text-neutral-800 hover:bg-neutral-200"
            >
              Today
            </button>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => handleStep(-1)}
                aria-label="Previous"
                className="rounded-lg border border-gabay-border p-1.5 text-neutral-700 hover:bg-gabay-card-muted"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => handleStep(1)}
                aria-label="Next"
                className="rounded-lg border border-gabay-border p-1.5 text-neutral-700 hover:bg-gabay-card-muted"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
            <h2 className="ml-1 text-base font-bold text-[#0A0A0A]">
              {MONTH_NAMES[month]} {year}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* Search */}
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-neutral-400" />
              <input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search schedule..."
                className="w-44 rounded-lg border border-gabay-border bg-gabay-canvas py-1.5 pl-8 pr-2.5 text-xs text-[#0A0A0A] placeholder:text-neutral-400 focus:border-gabay-cyan focus:bg-white focus:outline-none"
              />
            </div>

            {/* Week / Month / Agenda Switcher */}
            <div className="inline-flex rounded-lg border border-gabay-border bg-gabay-card-muted p-0.5 text-xs">
              {(["week", "month", "agenda"] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setViewMode(mode)}
                  className={`rounded-md px-3 py-1 font-semibold capitalize transition ${
                    viewMode === mode
                      ? "bg-gabay-black text-white shadow-sm"
                      : "text-neutral-600 hover:text-black"
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>

            {/* Coordinator Calendar Selector & Add Schedule Button */}
            {isCoordinator ? (
              <>
                <select
                  value={coordCalendarFilter}
                  onChange={(e) =>
                    setCoordCalendarFilter(
                      e.target.value as typeof coordCalendarFilter
                    )
                  }
                  aria-label="Choose calendar to display"
                  className="rounded-lg border border-gabay-border bg-gabay-canvas px-2.5 py-1.5 text-xs font-semibold text-neutral-800"
                >
                  <option value="ALL">All Calendars</option>
                  <option value="adviser">Adviser Calendar</option>
                  <option value="student">Student Calendar</option>
                  <option value="BSCS">BSCS Calendar</option>
                  <option value="BSIT">BSIT Calendar</option>
                </select>
                <button
                  type="button"
                  onClick={() => openAddModal()}
                  className="gabay-btn-dark py-1.5 text-xs"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Schedule
                </button>
              </>
            ) : (
              canAddWeeklyConsultation && (
                <button
                  type="button"
                  onClick={() => openAddModal()}
                  className="gabay-btn-dark py-1.5 text-xs"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Weekly Consultation
                </button>
              )
            )}
          </div>
        </div>

        {/* MONTH VIEW (LMS Grid with Inline Color-Coded Event Pills) */}
        {viewMode === "month" && (
          <div className="overflow-x-auto">
            <div className="min-w-[760px]">
              <div className="grid grid-cols-7 border-b border-gabay-border bg-gabay-canvas text-center text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
                {WEEKDAYS.map((day) => (
                  <div key={day} className="py-2.5">
                    {day}
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-7 divide-x divide-y divide-gabay-border">
                {monthCells.map((cell, idx) => {
                  if (!cell) {
                    return (
                      <div
                        key={`empty-${idx}`}
                        className="min-h-[118px] bg-gabay-canvas/60 p-2"
                      />
                    );
                  }
                  const isFocusDay = cell.dateStr === "2026-10-19";
                  return (
                    <div
                      key={cell.dateStr}
                      onDoubleClick={() => {
                        if (isCoordinator) openAddModal(cell.dateStr);
                      }}
                      className={`min-h-[118px] p-2 transition ${
                        isFocusDay ? "bg-gabay-cyan/5" : "bg-white"
                      }`}
                    >
                      <div className="mb-1.5 flex items-center justify-between">
                        <span
                          className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold ${
                            isFocusDay
                              ? "bg-gabay-black text-white"
                              : "text-neutral-700"
                          }`}
                        >
                          {cell.dayNum}
                        </span>
                        <button
                          type="button"
                          onClick={() => openAddModal(cell.dateStr)}
                          title={
                            isCoordinator
                              ? "Add schedule on this day"
                              : "Add weekly consultation on this day"
                          }
                          className="rounded p-0.5 text-neutral-400 opacity-0 transition hover:bg-gabay-card-muted hover:text-black [div:hover>&]:opacity-100"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>

                      <div className="space-y-1">
                        {cell.events.map((ev) => (
                          <button
                            key={ev.id}
                            type="button"
                            onClick={() => setActiveEvent(ev)}
                            style={{
                              borderLeftColor: ev.color,
                              backgroundColor: `${ev.color}16`,
                            }}
                            className="block w-full truncate rounded border-l-[3px] px-1.5 py-1 text-left text-[11px] transition hover:opacity-85"
                          >
                            <span className="block truncate font-mono text-[9px] font-semibold text-neutral-600">
                              {ev.time}
                            </span>
                            <span className="block truncate font-semibold text-[#0A0A0A]">
                              {ev.title}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* WEEK VIEW */}
        {viewMode === "week" && (
          <div className="grid divide-y divide-gabay-border md:grid-cols-7 md:divide-x md:divide-y-0">
            {weekDays.map((day) => (
              <div key={day.dateStr} className="min-h-[260px] p-3">
                <div className="mb-3 flex items-center justify-between border-b border-gabay-border pb-2">
                  <div>
                    <p className="text-[11px] font-semibold uppercase text-neutral-500">
                      {day.label}
                    </p>
                    <p className="text-sm font-bold text-[#0A0A0A]">
                      {day.monthShort} {day.dayNum}
                    </p>
                  </div>
                  {isCoordinator && (
                    <button
                      type="button"
                      onClick={() => openAddModal(day.dateStr)}
                      className="rounded p-1 text-neutral-400 hover:bg-gabay-card-muted hover:text-black"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>

                <div className="space-y-2">
                  {day.events.length === 0 ? (
                    <p className="text-[11px] text-neutral-400">No events</p>
                  ) : (
                    day.events.map((ev) => (
                      <button
                        key={ev.id}
                        type="button"
                        onClick={() => setActiveEvent(ev)}
                        style={{
                          borderLeftColor: ev.color,
                          backgroundColor: `${ev.color}14`,
                        }}
                        className="block w-full rounded-lg border-l-4 p-2 text-left text-xs transition hover:opacity-90"
                      >
                        <p className="font-mono text-[10px] font-semibold text-neutral-600">
                          {ev.time}
                        </p>
                        <p className="mt-0.5 font-bold text-[#0A0A0A]">
                          {ev.title}
                        </p>
                        <p className="mt-0.5 truncate text-[11px] text-neutral-500">
                          {ev.location}
                        </p>
                      </button>
                    ))
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* AGENDA VIEW */}
        {viewMode === "agenda" && (
          <div className="divide-y divide-gabay-border p-5">
            {agendaEvents.length === 0 ? (
              <p className="py-8 text-center text-xs text-neutral-500">
                No schedules found for {MONTH_NAMES[month]} {year}.
              </p>
            ) : (
              agendaEvents.map((ev) => (
                <div
                  key={ev.id}
                  onClick={() => setActiveEvent(ev)}
                  className="flex cursor-pointer flex-wrap items-center justify-between gap-3 py-3.5 transition hover:bg-gabay-canvas px-2 rounded-lg"
                >
                  <div className="flex items-start gap-3">
                    <span
                      style={{ backgroundColor: ev.color }}
                      className="mt-1 h-3 w-3 shrink-0 rounded-full"
                    />
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-bold text-neutral-600">
                          {ev.date}
                        </span>
                        <span className="text-sm font-bold text-[#0A0A0A]">
                          {ev.title}
                        </span>
                        <span
                          style={{
                            color: ev.color,
                            backgroundColor: `${ev.color}18`,
                          }}
                          className="rounded-full px-2 py-0.5 text-[10px] font-bold"
                        >
                          {ev.priorityLabel}
                        </span>
                      </div>
                      {ev.description && (
                        <p className="mt-1 text-xs text-neutral-600">
                          {ev.description}
                        </p>
                      )}
                      <p className="mt-1 text-[11px] text-neutral-500">
                        {ev.time} · {ev.location} · Visible to:{" "}
                        {audienceLabel(ev.audience)} ({ev.calendarScope})
                      </p>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </section>

      {/* Event Detail Modal */}
      {activeEvent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-panel border border-gabay-border bg-white p-6 shadow-card-md">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2">
                <span
                  style={{ backgroundColor: activeEvent.color }}
                  className="h-3 w-3 rounded-full"
                />
                <span
                  style={{
                    color: activeEvent.color,
                    backgroundColor: `${activeEvent.color}18`,
                  }}
                  className="rounded-full px-2.5 py-0.5 text-[11px] font-bold"
                >
                  {activeEvent.priorityLabel}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setActiveEvent(null)}
                className="rounded-lg p-1 text-neutral-400 hover:bg-gabay-card-muted hover:text-black"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <h3 className="mt-3 text-base font-bold text-[#0A0A0A]">
              {activeEvent.title}
            </h3>
            {activeEvent.description && (
              <p className="mt-2 text-xs leading-relaxed text-neutral-600">
                {activeEvent.description}
              </p>
            )}

            <div className="mt-4 space-y-2 rounded-xl bg-gabay-canvas p-3.5 text-xs text-neutral-700">
              <p className="flex items-center gap-2">
                <CalendarDays className="h-3.5 w-3.5 text-neutral-400" />
                <span className="font-mono font-semibold">
                  {activeEvent.date}
                </span>
              </p>
              <p className="flex items-center gap-2">
                <Clock className="h-3.5 w-3.5 text-neutral-400" />
                {activeEvent.time}
              </p>
              <p className="flex items-center gap-2">
                <MapPin className="h-3.5 w-3.5 text-neutral-400" />
                {activeEvent.location}
              </p>
              <p className="flex items-center gap-2">
                <Eye className="h-3.5 w-3.5 text-neutral-400" />
                Visible to: <strong>{audienceLabel(activeEvent.audience)}</strong>{" "}
                ({activeEvent.calendarScope} calendar)
              </p>
            </div>

            {isCoordinator && (
              <div className="mt-4 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => handleDelete(activeEvent)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-gabay-status-returned-bg px-3 py-2 text-xs font-semibold text-gabay-status-returned hover:bg-red-100"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete
                </button>
                <button
                  type="button"
                  onClick={() => openEditModal(activeEvent)}
                  className="gabay-btn-dark text-xs"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  Edit Schedule
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Add / Edit Schedule Modal (Full for Coordinator, Weekly Consultation Only for Adviser/Student) */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-lg rounded-panel border border-gabay-border bg-white p-6 shadow-card-md">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-[#0A0A0A]">
                  {!isCoordinator
                    ? "Schedule Weekly Consultation"
                    : editingId
                    ? "Edit Schedule"
                    : "Add New Schedule"}
                </h3>
                {!isCoordinator && (
                  <p className="text-xs text-neutral-500">
                    Weekly consultation only · Syncs to Adviser &amp; Student
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1 text-neutral-400 hover:bg-gabay-card-muted hover:text-black"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitSchedule} className="mt-4 space-y-3.5">
              <div>
                <label className="text-xs font-semibold text-neutral-700">
                  {isCoordinator
                    ? "What's it about (Schedule Title)"
                    : "Weekly Consultation Topic"}
                </label>
                <input
                  required
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  placeholder={
                    isCoordinator
                      ? "e.g. Proposal Defense Panel — Batch B"
                      : "e.g. Weekly Consultation #5 — Chapter 3 Review"
                  }
                  className="gabay-input mt-1 text-xs"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-neutral-700">
                  Description
                </label>
                <textarea
                  rows={2}
                  value={formDescription}
                  onChange={(e) => setFormDescription(e.target.value)}
                  placeholder="Details, deliverables, or instructions for attendees..."
                  className="gabay-input mt-1 text-xs"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="text-xs font-semibold text-neutral-700">
                    Date
                  </label>
                  <input
                    required
                    type="date"
                    value={formDate}
                    onChange={(e) => setFormDate(e.target.value)}
                    className="gabay-input mt-1 text-xs"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-neutral-700">
                    Time
                  </label>
                  <input
                    value={formTime}
                    onChange={(e) => setFormTime(e.target.value)}
                    placeholder="10:00 AM – 11:30 AM"
                    className="gabay-input mt-1 text-xs"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-neutral-700">
                    Location
                  </label>
                  <input
                    value={formLocation}
                    onChange={(e) => setFormLocation(e.target.value)}
                    placeholder="Room 204 / Online"
                    className="gabay-input mt-1 text-xs"
                  />
                </div>
              </div>

              {isCoordinator && (
                <>
                  {/* Prioritization Color Palette + Color Wheel */}
                  <div>
                    <label className="text-xs font-semibold text-neutral-700">
                      Prioritization Color
                    </label>
                    <div className="mt-1.5 flex flex-wrap items-center gap-2 rounded-lg border border-gabay-border bg-gabay-canvas p-2.5">
                      {SCHEDULE_PRIORITY_COLORS.map((preset) => {
                        const active =
                          formColor.toLowerCase() === preset.hex.toLowerCase();
                        return (
                          <button
                            key={preset.hex}
                            type="button"
                            onClick={() => {
                              setFormColor(preset.hex);
                              setFormPriorityLabel(preset.label);
                            }}
                            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition ${
                              active
                                ? "border-black bg-white shadow-sm"
                                : "border-transparent bg-white/70 hover:bg-white"
                            }`}
                          >
                            <span
                              style={{ backgroundColor: preset.hex }}
                              className="h-3 w-3 rounded-full"
                            />
                            {preset.label}
                          </button>
                        );
                      })}

                      <label className="ml-auto inline-flex cursor-pointer items-center gap-1.5 text-[11px] font-semibold text-neutral-700">
                        <span
                          style={{
                            background:
                              "conic-gradient(red, yellow, lime, aqua, blue, magenta, red)",
                          }}
                          className="relative flex h-6 w-6 items-center justify-center rounded-full border border-neutral-300"
                        >
                          <input
                            type="color"
                            value={formColor}
                            onChange={(e) => {
                              setFormColor(e.target.value);
                              setFormPriorityLabel("Custom Priority");
                            }}
                            aria-label="Custom schedule color wheel"
                            className="absolute inset-0 cursor-pointer opacity-0"
                          />
                        </span>
                        Custom
                      </label>
                    </div>
                  </div>

                  {/* Audience & Calendar Scope */}
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className="text-xs font-semibold text-neutral-700">
                        Who&apos;s going to see it
                      </label>
                      <select
                        value={formAudience}
                        onChange={(e) =>
                          setFormAudience(e.target.value as ScheduleAudience)
                        }
                        className="gabay-input mt-1 text-xs"
                      >
                        <option value="both">
                          Adviser &amp; Student (Both)
                        </option>
                        <option value="adviser">Adviser Only</option>
                        <option value="student">Student Only</option>
                        <option value="coordinator">Coordinator Only</option>
                      </select>
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-neutral-700">
                        Which calendar shows it
                      </label>
                      <select
                        value={formCalendarScope}
                        onChange={(e) =>
                          setFormCalendarScope(
                            e.target.value as ScheduleCalendarScope
                          )
                        }
                        className="gabay-input mt-1 text-xs"
                      >
                        <option value="ALL">
                          All Calendars (BSCS &amp; BSIT)
                        </option>
                        <option value="BSCS">BSCS Calendar</option>
                        <option value="BSIT">BSIT Calendar</option>
                      </select>
                    </div>
                  </div>
                </>
              )}

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="gabay-btn-light text-xs"
                >
                  Cancel
                </button>
                <button type="submit" className="gabay-btn-cobalt text-xs">
                  {editingId
                    ? "Save Changes"
                    : isCoordinator
                    ? "Publish Schedule & Notify"
                    : "Add Weekly Consultation"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
