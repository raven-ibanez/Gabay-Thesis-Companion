"use client";

import { useState } from "react";
import { CalendarDays, Clock, MapPin } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { StatusBadge } from "@/components/StatusBadge";

const ADVISER_EVENTS = [
  {
    day: 14,
    group: "Group 1 · BSCS",
    title: "Weekly Consultation #3 — RRL Synthesis",
    time: "2:00 PM – 3:00 PM",
    location: "CCS Faculty Room 302",
    kind: "consultation" as const,
  },
  {
    day: 19,
    group: "Group 2 · BSIT",
    title: "Capstone 1 Pre-Defense Endorsement Review",
    time: "10:00 AM – 11:00 AM",
    location: "CCS Consultation Pod 2",
    kind: "endorsement" as const,
  },
  {
    day: 20,
    group: "Group 3 · BSCS",
    title: "Thesis 2 Mock Defense & Rubric Scoring",
    time: "3:00 PM – 4:30 PM",
    location: "CS Seminar Room 204",
    kind: "endorsement" as const,
  },
  {
    day: 28,
    group: "Group 1 · BSCS",
    title: "Chapters 1–3 Draft Walkthrough",
    time: "1:30 PM – 2:30 PM",
    location: "CCS Faculty Room 302",
    kind: "consultation" as const,
  },
];

const DAYS = Array.from({ length: 31 }, (_, i) => i + 1);
const HIGHLIGHTED = new Set([19, 20, 28]);

export default function AdviserSchedulesPage() {
  const [selectedDay, setSelectedDay] = useState(19);
  const dayEvents = ADVISER_EVENTS.filter((e) => e.day === selectedDay);

  return (
    <AppShell breadcrumb="Schedules" title="Schedules">
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-5 lg:col-span-8">
          <section className="rounded-panel border border-[#94A3B8] bg-gabay-calendar-bg p-6 shadow-card">
            <div className="mb-5 flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-[#0A0A0A]">
                  October 2026
                </h2>
                <p className="text-xs text-neutral-600">
                  Advisee Consultation &amp; Defense Endorsement Calendar
                </p>
              </div>
              <span className="rounded-full bg-[#7A8794] px-3 py-1 text-xs font-semibold text-white">
                3 Active Groups
              </span>
            </div>

            <div className="mb-2 grid grid-cols-7 text-center text-[11px] font-semibold text-neutral-600">
              {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
                <div key={d}>{d}</div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-2.5">
              {DAYS.map((day) => {
                const hasEvent = ADVISER_EVENTS.some((e) => e.day === day);
                const isSelected = selectedDay === day;
                return (
                  <button
                    key={day}
                    type="button"
                    onClick={() => setSelectedDay(day)}
                    className={`flex h-12 flex-col items-center justify-center rounded-lg text-xs font-semibold transition ${
                      isSelected
                        ? "bg-gabay-black text-white"
                        : HIGHLIGHTED.has(day)
                        ? "bg-gabay-calendar-active text-white"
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

          <div className="grid gap-5 sm:grid-cols-2">
            <section className="gabay-card bg-gabay-canvas p-5">
              <h3 className="text-sm font-bold text-[#0A0A0A]">
                Consultation Slots
              </h3>
              <ul className="mt-3 space-y-2 text-xs">
                {ADVISER_EVENTS.filter((e) => e.kind === "consultation").map(
                  (ev) => (
                    <li
                      key={ev.title}
                      className="rounded-lg border border-gabay-border bg-white p-3"
                    >
                      <p className="font-bold text-[#0A0A0A]">
                        {ev.group} · Oct {ev.day}
                      </p>
                      <p className="text-neutral-600">{ev.title}</p>
                    </li>
                  )
                )}
              </ul>
            </section>
            <section className="gabay-card bg-gabay-canvas p-5">
              <h3 className="text-sm font-bold text-[#0A0A0A]">
                Endorsement Reviews
              </h3>
              <ul className="mt-3 space-y-2 text-xs">
                {ADVISER_EVENTS.filter((e) => e.kind === "endorsement").map(
                  (ev) => (
                    <li
                      key={ev.title}
                      className="rounded-lg border border-gabay-border bg-white p-3"
                    >
                      <p className="font-bold text-[#0A0A0A]">
                        {ev.group} · Oct {ev.day}
                      </p>
                      <p className="text-neutral-600">{ev.title}</p>
                    </li>
                  )
                )}
              </ul>
            </section>
          </div>
        </div>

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
                No scheduled sessions on October {selectedDay}.
              </p>
            ) : (
              dayEvents.map((ev) => (
                <article
                  key={ev.title}
                  className="rounded-xl border border-gabay-border bg-white p-4 text-xs"
                >
                  <StatusBadge
                    label={ev.group}
                    tone={ev.kind === "endorsement" ? "verified" : "active"}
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
