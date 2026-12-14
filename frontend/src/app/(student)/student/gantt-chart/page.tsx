"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { CalendarRange, Trash2, X } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { StatusBadge } from "@/components/StatusBadge";
import { useAuth } from "@/hooks/useAuth";
import { api } from "@/lib/api";
import { getPreviewGroup, PREVIEW_MILESTONES } from "@/lib/preview-data";
import type { GroupDetail, Milestone } from "@/lib/types";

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

const PREDEFINED_GANTT_COLORS = [
  { label: "Red", hex: "#FF1E1E" },
  { label: "Blue", hex: "#113BFF" },
  { label: "Yellow", hex: "#FFE600" },
  { label: "Green", hex: "#15E615" },
  { label: "Orange", hex: "#FF5400" },
  { label: "Pink", hex: "#F70C7B" },
  { label: "Cyan", hex: "#26C2F0" },
  { label: "Violet", hex: "#7C3AED" },
];

const TODAY_MARKER = new Date("2026-10-15").getTime();

function buildMonthRange(startYm: string, endYm: string) {
  const [sy, sm] = startYm.split("-").map(Number);
  const [ey, em] = endYm.split("-").map(Number);
  if (!sy || !sm || !ey || !em) return [];
  const start = new Date(sy, sm - 1, 1);
  const end = new Date(ey, em - 1, 1);
  if (end < start) return [];

  const list: { ym: string; label: string; year: number; month: number }[] = [];
  const cursor = new Date(start);
  let guard = 0;
  while (cursor <= end && guard < 24) {
    const y = cursor.getFullYear();
    const m = cursor.getMonth();
    list.push({
      ym: `${y}-${String(m + 1).padStart(2, "0")}`,
      label: MONTH_NAMES[m],
      year: y,
      month: m,
    });
    cursor.setMonth(cursor.getMonth() + 1);
    guard += 1;
  }
  return list;
}

export default function StudentGanttChartPage() {
  const { user, groups, isPreviewMode, previewProgram } = useAuth();
  const groupId = groups[0]?.id;
  const effectiveProgram = user?.program ?? previewProgram;

  const [group, setGroup] = useState<GroupDetail>(() =>
    getPreviewGroup(effectiveProgram)
  );
  const [milestones, setMilestones] = useState<Milestone[]>(PREVIEW_MILESTONES);

  // Customizable timeline range
  const [startMonthYm, setStartMonthYm] = useState("2026-08");
  const [endMonthYm, setEndMonthYm] = useState("2027-05");
  const [showCustomizeMonths, setShowCustomizeMonths] = useState(false);

  // Bottom "Add a task" inline form with predefined colors & color wheel
  const [taskName, setTaskName] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [selectedColor, setSelectedColor] = useState<string>("#113BFF");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isPreviewMode || !groupId) {
      setGroup(getPreviewGroup(effectiveProgram));
      return;
    }
    Promise.all([api.getGroup(groupId), api.listMilestones(groupId)])
      .then(([g, ms]) => {
        setGroup(g);
        if (ms.length > 0) setMilestones(ms);
      })
      .catch(() => {});
  }, [groupId, isPreviewMode, effectiveProgram]);

  const monthsList = useMemo(() => {
    const built = buildMonthRange(startMonthYm, endMonthYm);
    return built.length > 0 ? built : buildMonthRange("2026-08", "2027-05");
  }, [startMonthYm, endMonthYm]);

  const rangeStart = useMemo(() => {
    const first = monthsList[0];
    return new Date(first.year, first.month, 1).getTime();
  }, [monthsList]);

  const rangeEnd = useMemo(() => {
    const last = monthsList[monthsList.length - 1];
    return new Date(last.year, last.month + 1, 0, 23, 59, 59).getTime();
  }, [monthsList]);

  const totalSpan = Math.max(rangeEnd - rangeStart, 1);

  const pctFromDate = (dateStr: string): number => {
    const ts = new Date(dateStr).getTime();
    if (Number.isNaN(ts)) return 0;
    const clamped = Math.max(rangeStart, Math.min(rangeEnd, ts));
    return ((clamped - rangeStart) / totalSpan) * 100;
  };

  const todayVisible = TODAY_MARKER >= rangeStart && TODAY_MARKER <= rangeEnd;
  const todayLeftPct = ((TODAY_MARKER - rangeStart) / totalSpan) * 100;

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
        setMilestones((prev) => [...prev, { ...created, color: selectedColor }]);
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
          color: selectedColor,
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

  const handleDelete = async (id: string) => {
    setMilestones((prev) => prev.filter((m) => m.id !== id));
    if (!isPreviewMode && groupId) {
      await api.deleteMilestone(groupId, id).catch(() => {});
    }
  };

  return (
    <AppShell breadcrumb="Gantt Chart" title="Gantt Chart">
      {/* Main Thesis Timeline Card */}
      <section className="gabay-card p-6">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-[#0A0A0A]">
              Thesis timeline
            </h2>
            <p className="text-xs text-neutral-500">
              {group.program === "BSCS" ? "ComSci · BSCS" : group.program} ·{" "}
              {group.current_term_label} · AY {group.academic_year} (
              {monthsList[0]?.label} – {monthsList[monthsList.length - 1]?.label}
              )
            </p>
          </div>

          <button
            type="button"
            onClick={() => setShowCustomizeMonths(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-gabay-border bg-white px-3 py-1.5 text-xs font-semibold text-neutral-700 hover:bg-gabay-card-muted"
          >
            <CalendarRange className="h-3.5 w-3.5" />
            Customize Months ({monthsList.length})
          </button>
        </div>

        {/* Scrollable Month Grid */}
        <div className="overflow-x-auto pb-4">
          <div className="min-w-[820px]">
            {/* Header Row: Milestone label + Customizable Months */}
            <div className="grid grid-cols-12 border-b border-gabay-border pb-2.5 text-xs font-medium text-neutral-700">
              <div className="col-span-3 pr-3 text-neutral-500">Milestone</div>
              <div
                style={{
                  gridTemplateColumns: `repeat(${monthsList.length}, minmax(0, 1fr))`,
                }}
                className="col-span-9 grid text-center"
              >
                {monthsList.map((m) => (
                  <div key={m.ym}>{m.label}</div>
                ))}
              </div>
            </div>

            {/* Bars Grid with vertical Today line */}
            <div className="relative">
              <div className="pointer-events-none absolute inset-0 grid grid-cols-12">
                <div className="col-span-3" />
                <div
                  style={{
                    gridTemplateColumns: `repeat(${monthsList.length}, minmax(0, 1fr))`,
                  }}
                  className="relative col-span-9 grid"
                >
                  {monthsList.map((m) => (
                    <div
                      key={m.ym}
                      className="border-l border-gabay-border/70 first:border-l"
                    />
                  ))}
                  {todayVisible && (
                    <div
                      style={{ left: `${todayLeftPct}%` }}
                      className="absolute bottom-0 top-0 z-10 w-[1.5px] bg-neutral-600"
                    >
                      <span className="absolute -bottom-6 -translate-x-1/2 rounded bg-[#111827] px-2 py-0.5 text-[10px] font-semibold text-white">
                        Today
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {/* Milestone Rows */}
              <div className="divide-y divide-gabay-border/60">
                {milestones.map((m, idx) => {
                  const left = pctFromDate(m.start_date);
                  const right = pctFromDate(m.end_date);
                  const width = Math.max(right - left, 4.5);
                  const barHex =
                    m.color ||
                    PREDEFINED_GANTT_COLORS[
                      idx % PREDEFINED_GANTT_COLORS.length
                    ].hex;

                  return (
                    <div
                      key={m.id}
                      className="group grid grid-cols-12 items-center py-3"
                    >
                      <div className="col-span-3 flex items-center justify-between gap-2 pr-4">
                        <div className="min-w-0">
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
                        <button
                          type="button"
                          onClick={() => void handleDelete(m.id)}
                          title="Remove milestone"
                          className="opacity-0 transition group-hover:opacity-100 text-neutral-400 hover:text-gabay-status-returned"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <div className="relative col-span-9 h-7">
                        <div
                          style={{
                            left: `${Math.min(left, 95)}%`,
                            width: `${Math.min(width, 100 - Math.min(left, 95))}%`,
                            backgroundColor: barHex,
                          }}
                          title={`${m.title} (${m.start_date} to ${m.end_date}) · ${m.progress_percent}%`}
                          className="absolute top-1/2 h-4 -translate-y-1/2 rounded-[5px] shadow-gantt-bar transition-all"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Bottom "Add a task" Section with Color Palette & Color Wheel */}
      <section className="mt-8">
        <h2 className="text-sm font-bold text-[#0A0A0A]">Add a task</h2>
        <div className="mt-1.5 border-t-2 border-black pt-4">
          <form onSubmit={handleAdd} className="space-y-4">
            <div className="grid items-end gap-4 sm:grid-cols-12">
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
            </div>

            {/* Color Palette: Predefined Swatches + Color Wheel */}
            <div className="flex flex-wrap items-center gap-3 rounded-card border border-gabay-border bg-white px-4 py-3 shadow-card">
              <span className="text-xs font-semibold text-neutral-700">
                Bar Color Palette:
              </span>
              <div className="flex flex-wrap items-center gap-2">
                {PREDEFINED_GANTT_COLORS.map((swatch) => {
                  const active =
                    selectedColor.toLowerCase() === swatch.hex.toLowerCase();
                  return (
                    <button
                      key={swatch.hex}
                      type="button"
                      onClick={() => setSelectedColor(swatch.hex)}
                      title={`${swatch.label} (${swatch.hex})`}
                      style={{ backgroundColor: swatch.hex }}
                      className={`h-6 w-6 rounded-full border transition ${
                        active
                          ? "scale-110 border-black ring-2 ring-black/25"
                          : "border-black/15 hover:scale-105"
                      }`}
                    />
                  );
                })}
              </div>

              <div className="h-5 w-px bg-gabay-border" />

              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-neutral-700">
                <span
                  title="Pick any custom color from color wheel"
                  style={{
                    background:
                      "conic-gradient(red, yellow, lime, aqua, blue, magenta, red)",
                  }}
                  className="relative flex h-7 w-7 items-center justify-center rounded-full border border-neutral-300 shadow-sm"
                >
                  <span
                    style={{ backgroundColor: selectedColor }}
                    className="h-3.5 w-3.5 rounded-full border border-white shadow"
                  />
                  <input
                    type="color"
                    value={selectedColor}
                    onChange={(e) => setSelectedColor(e.target.value)}
                    aria-label="Custom color wheel"
                    className="absolute inset-0 cursor-pointer opacity-0"
                  />
                </span>
                <span>Color Wheel</span>
                <span className="rounded bg-gabay-card-muted px-2 py-0.5 font-mono text-[11px] uppercase text-neutral-700">
                  {selectedColor}
                </span>
              </label>
            </div>
          </form>

          {error && (
            <p className="mt-2 text-xs font-semibold text-gabay-status-returned">
              {error}
            </p>
          )}
        </div>
      </section>

      {/* Customize Gantt Months Modal */}
      {showCustomizeMonths && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-panel border border-gabay-border bg-white p-6 shadow-card-md">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[#0A0A0A]">
                Customize Timeline Months
              </h3>
              <button
                type="button"
                onClick={() => setShowCustomizeMonths(false)}
                className="rounded-lg p-1 text-neutral-400 hover:bg-gabay-card-muted hover:text-black"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-4 text-xs">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="font-semibold text-neutral-700">
                    Start Month
                  </label>
                  <input
                    type="month"
                    value={startMonthYm}
                    onChange={(e) => setStartMonthYm(e.target.value)}
                    className="gabay-input mt-1 text-xs"
                  />
                </div>
                <div>
                  <label className="font-semibold text-neutral-700">
                    End Month
                  </label>
                  <input
                    type="month"
                    value={endMonthYm}
                    onChange={(e) => setEndMonthYm(e.target.value)}
                    className="gabay-input mt-1 text-xs"
                  />
                </div>
              </div>

              <div>
                <p className="font-semibold text-neutral-700">Quick Presets</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {[
                    { label: "Aug – May (10 mo)", s: "2026-08", e: "2027-05" },
                    { label: "Aug – Dec (5 mo)", s: "2026-08", e: "2026-12" },
                    { label: "Jan – May (5 mo)", s: "2027-01", e: "2027-05" },
                    { label: "Full Year (12 mo)", s: "2026-06", e: "2027-05" },
                  ].map((p) => (
                    <button
                      key={p.label}
                      type="button"
                      onClick={() => {
                        setStartMonthYm(p.s);
                        setEndMonthYm(p.e);
                      }}
                      className="rounded-full border border-gabay-border bg-gabay-canvas px-3 py-1.5 font-semibold text-neutral-700 hover:bg-neutral-200"
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="button"
                  onClick={() => setShowCustomizeMonths(false)}
                  className="gabay-btn-dark text-xs"
                >
                  Apply Timeline
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
