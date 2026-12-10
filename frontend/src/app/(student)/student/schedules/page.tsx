"use client";

import { useState } from "react";
import { CalendarDays, Clock, MapPin } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { StatusBadge } from "@/components/StatusBadge";

interface ScheduleEvent {
  day: number;
  title: string;
  time: string;
  location: string;
  kind: "consultation" | "deadline" | "defense";
}

const OCTOBER_EVENTS: ScheduleEvent[] = [
  {
    day: 14,
    title: "Weekly Adviser Consultation (#3)",
    time: "2:00 PM – 3:00 PM",
    location: "CCS Faculty Room 302",
    kind: "consultation",
  },
  {
    day: 18,
    title: "Chapter 2 RRL Revision Cutoff",
    time: "11:59 PM",
    location: "Gabay Manuscript Evaluator",
    kind: "deadline",
  },
  {
    day: 19,
    title: "Benchmark Testbed Architecture Review",
    time: "10:00 AM – 11:30 AM",
    location: "CS Research Lab B",
    kind: "consultation",
  },
  {
    day: 20,
    title: "Pre-Endorsement Progress Check",
    time: "3:00 PM – 4:00 PM",
    location: "CCS Faculty Room 302",
    kind: "defense",
  },
  {
    day: 24,
    title: "Signed ACF #4 Submission",
    time: "5:00 PM",
    location: "Gabay ACF Tracker",
    kind: "deadline",
  },
  {
    day: 28,
    title: "Full Chapters 1–3 Draft Review",
    time: "1:30 PM – 2:30 PM",
    location: "CCS Consultation Pod 1",
    kind: "consultation",
  },
];

const DAYS = Array.from({ length: 31 }, (_, i) => i + 1);
const HIGHLIGHTED_DAYS = new Set([18, 19, 20]);

export default function StudentSchedulesPage() {
  const [selectedDay, setSelectedDay] = useState<number>(19);

  const dayEvents = OCTOBER_EVENTS.filter((e) => e.day === selectedDay);

  return (
    <AppShell breadcrumb="Schedules" title="Schedules">
      {/* 2-Column Figma Schedules Layout */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left Wide Column: Soft Slate-Blue Calendar + 2 Bottom Cards */}
        <div className="space-y-5 lg:col-span-8">
          <section className="rounded-panel border border-[#94A3B8] bg-gabay-calendar-bg p-6 shadow-card">
            <div className="mb-5 flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-[#0A0A0A]">
                  October 2026
                </h2>
                <p className="text-xs text-neutral-600">
                  Thesis 1 Consultation &amp; Milestone Schedule
                </p>
              </div>
              <span className="rounded-full bg-[#7A8794] px-3 py-1 text-xs font-semibold text-white">
                Week 6 Active
              </span>
            </div>

            <div className="mb-2 grid grid-cols-7 text-center text-[11px] font-semibold text-neutral-600">
              {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
                <div key={d}>{d}</div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-2.5">
              {DAYS.map((day) => {
                const hasEvent = OCTOBER_EVENTS.some((e) => e.day === day);
                const isMidHighlight = HIGHLIGHTED_DAYS.has(day);
                const isSelected = selectedDay === day;
                return (
                  <button
                    key={day}
                    type="button"
                    onClick={() => setSelectedDay(day)}
                    className={`relative flex h-12 flex-col items-center justify-center rounded-lg text-xs font-semibold transition ${
                      isSelected
                        ? "bg-gabay-black text-white shadow-sm"
                        : isMidHighlight
                        ? "bg-gabay-calendar-active text-white hover:bg-[#74818E]"
                        : "bg-gabay-calendar-cell text-neutral-800 hover:bg-[#B2C1CE]"
                    }`}
                  >
                    <span>{day}</span>
                    {hasEvent && (
                      <span
                        className={`mt-1 h-1.5 w-1.5 rounded-full ${
                          isSelected ? "bg-gabay-cyan" : "bg-[#0A0A0A]"
                        }`}
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </section>

          {/* 2 Bottom Summary Cards (Matches Figma Schedules bottom-left pair) */}
          <div className="grid gap-5 sm:grid-cols-2">
            <section className="gabay-card bg-gabay-canvas p-5">
              <h3 className="text-sm font-bold text-[#0A0A0A]">
                Upcoming Consultations
              </h3>
              <ul className="mt-3 space-y-2.5 text-xs">
                {OCTOBER_EVENTS.filter((e) => e.kind === "consultation").map(
                  (ev) => (
                    <li
                      key={`${ev.day}-${ev.title}`}
                      className="rounded-lg bg-white p-3 border border-gabay-border"
                    >
                      <p className="font-semibold text-[#0A0A0A]">{ev.title}</p>
                      <p className="mt-0.5 text-neutral-500">
                        Oct {ev.day} · {ev.time}
                      </p>
                    </li>
                  )
                )}
              </ul>
            </section>

            <section className="gabay-card bg-gabay-canvas p-5">
              <h3 className="text-sm font-bold text-[#0A0A0A]">
                Deadlines &amp; Defense Gates
              </h3>
              <ul className="mt-3 space-y-2.5 text-xs">
                {OCTOBER_EVENTS.filter((e) => e.kind !== "consultation").map(
                  (ev) => (
                    <li
                      key={`${ev.day}-${ev.title}`}
                      className="rounded-lg bg-white p-3 border border-gabay-border"
                    >
                      <p className="font-semibold text-[#0A0A0A]">{ev.title}</p>
                      <p className="mt-0.5 text-neutral-500">
                        Oct {ev.day} · {ev.time}
                      </p>
                    </li>
                  )
                )}
              </ul>
            </section>
          </div>
        </div>

        {/* Right Tall Agenda Panel (Matches Figma Schedules right card) */}
        <aside className="gabay-card bg-gabay-canvas p-6 lg:col-span-4">
          <div className="flex items-center gap-2">
            <CalendarDays className="h-4 w-4 text-gabay-cyan" />
            <h2 className="text-sm font-bold text-[#0A0A0A]">
              October {selectedDay}, 2026
            </h2>
          </div>

          <div className="mt-4 space-y-3">
            {dayEvents.length === 0 ? (
              <p className="rounded-xl border border-dashed border-gabay-border bg-white p-5 text-center text-xs text-neutral-500">
                No consultations or deadlines scheduled for October {selectedDay}.
              </p>
            ) : (
              dayEvents.map((ev) => (
                <article
                  key={ev.title}
                  className="rounded-xl border border-gabay-border bg-white p-4 text-xs"
                >
                  <StatusBadge
                    label={ev.kind.toUpperCase()}
                    tone={
                      ev.kind === "defense"
                        ? "returned"
                        : ev.kind === "deadline"
                        ? "pending"
                        : "active"
                    }
                  />
                  <h3 className="mt-2 text-sm font-bold text-[#0A0A0A]">
                    {ev.title}
                  </h3>
                  <p className="mt-2 flex items-center gap-1.5 text-neutral-600">
                    <Clock className="h-3.5 w-3.5 text-neutral-400" />
                    {ev.time}
                  </p>
                  <p className="mt-1 flex items-center gap-1.5 text-neutral-600">
                    <MapPin className="h-3.5 w-3.5 text-neutral-400" />
                    {ev.location}
                  </p>
                </article>
              ))
            )}
          </div>
        </aside>
      </div>
    </AppShell>
  );
}
