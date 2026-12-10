"use client";

import { useState } from "react";
import { CalendarDays, Clock, MapPin } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { StatusBadge } from "@/components/StatusBadge";

const COORD_EVENTS = [
  {
    day: 18,
    track: "BSCS & BSIT",
    title: "Adviser Endorsement Cutoff (Midterm Defense)",
    time: "5:00 PM",
    location: "Gabay FSM Portal",
    kind: "cutoff" as const,
  },
  {
    day: 19,
    track: "BSIT · Capstone 1",
    title: "Capstone 1 Proposal Defense Panel — Batch A",
    time: "9:00 AM – 4:00 PM",
    location: "CCS Auditorium / Room 201",
    kind: "defense" as const,
  },
  {
    day: 20,
    track: "BSCS · Thesis 2",
    title: "Thesis 2 Final Oral Defense — Batch A",
    time: "1:00 PM – 5:00 PM",
    location: "CS Seminar Room 204",
    kind: "defense" as const,
  },
  {
    day: 27,
    track: "BSCS & BSIT",
    title: "Post-Defense Clearance & Term Advancement Window",
    time: "8:00 AM – 5:00 PM",
    location: "Program Coordinator Office",
    kind: "clearance" as const,
  },
];

const DAYS = Array.from({ length: 31 }, (_, i) => i + 1);
const HIGHLIGHTED = new Set([18, 19, 20]);

export default function CoordinatorSchedulesPage() {
  const [selectedDay, setSelectedDay] = useState(19);
  const dayEvents = COORD_EVENTS.filter((e) => e.day === selectedDay);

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
                  Institutional Defense, Clearance &amp; Term Advancement Calendar
                </p>
              </div>
              <span className="rounded-full bg-[#7A8794] px-3 py-1 text-xs font-semibold text-white">
                AY 2026–2027
              </span>
            </div>

            <div className="mb-2 grid grid-cols-7 text-center text-[11px] font-semibold text-neutral-600">
              {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
                <div key={d}>{d}</div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-2.5">
              {DAYS.map((day) => {
                const hasEvent = COORD_EVENTS.some((e) => e.day === day);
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
                Scheduled Defense Panels
              </h3>
              <ul className="mt-3 space-y-2 text-xs">
                {COORD_EVENTS.filter((e) => e.kind === "defense").map((ev) => (
                  <li
                    key={ev.title}
                    className="rounded-lg border border-gabay-border bg-white p-3"
                  >
                    <p className="font-bold text-[#0A0A0A]">
                      {ev.track} · Oct {ev.day}
                    </p>
                    <p className="text-neutral-600">{ev.title}</p>
                  </li>
                ))}
              </ul>
            </section>

            <section className="gabay-card bg-gabay-canvas p-5">
              <h3 className="text-sm font-bold text-[#0A0A0A]">
                Clearance &amp; Advancement Cutoffs
              </h3>
              <ul className="mt-3 space-y-2 text-xs">
                {COORD_EVENTS.filter((e) => e.kind !== "defense").map((ev) => (
                  <li
                    key={ev.title}
                    className="rounded-lg border border-gabay-border bg-white p-3"
                  >
                    <p className="font-bold text-[#0A0A0A]">
                      {ev.track} · Oct {ev.day}
                    </p>
                    <p className="text-neutral-600">{ev.title}</p>
                  </li>
                ))}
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
                No institutional defense or clearance events on October{" "}
                {selectedDay}.
              </p>
            ) : (
              dayEvents.map((ev) => (
                <article
                  key={ev.title}
                  className="rounded-xl border border-gabay-border bg-white p-4 text-xs"
                >
                  <StatusBadge
                    label={ev.track}
                    tone={ev.kind === "defense" ? "returned" : "verified"}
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
