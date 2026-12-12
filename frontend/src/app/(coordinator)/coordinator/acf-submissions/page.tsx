"use client";

import { useMemo, useState } from "react";
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  FileScan,
  Search,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { StatusBadge } from "@/components/StatusBadge";
import { usePortalStore } from "@/lib/portal-store";
import { PREVIEW_ADVISER_ACF_QUEUE } from "@/lib/preview-portal-data";
import type { AcfRecord, GroupDetail } from "@/lib/types";

function weekLabelFromDate(dateStr: string, consultationNumber: number): string {
  const ts = new Date(dateStr).getTime();
  if (!Number.isNaN(ts)) {
    const startOfTerm = new Date("2026-09-14").getTime();
    const diffWeeks = Math.max(
      1,
      Math.floor((ts - startOfTerm) / (7 * 24 * 60 * 60 * 1000)) + 1
    );
    return `Week ${diffWeeks} · Consultation #${consultationNumber}`;
  }
  return `Week ${consultationNumber} · Consultation #${consultationNumber}`;
}

export default function CoordinatorAcfSubmissionsPage() {
  const { groupsCatalog: groups } = usePortalStore();
  const [search, setSearch] = useState("");
  const [sectionFilter, setSectionFilter] = useState("ALL");
  const [selectedGroup, setSelectedGroup] = useState<GroupDetail | null>(null);

  const availableSections = useMemo(
    () =>
      Array.from(
        new Set(groups.map((g) => g.section || `${g.program}-4A`))
      ).sort(),
    [groups]
  );

  const filteredGroups = useMemo(() => {
    return groups.filter((g) => {
      const sec = g.section || `${g.program}-4A`;
      if (sectionFilter !== "ALL" && sec !== sectionFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return `${g.group_code} ${g.title} ${g.program} ${sec} ${g.adviser_name ?? ""}`
          .toLowerCase()
          .includes(q);
      }
      return true;
    });
  }, [groups, sectionFilter, search]);

  const getGroupAcfs = (groupId: string): AcfRecord[] => {
    return PREVIEW_ADVISER_ACF_QUEUE.filter((a) => a.group_id === groupId).sort(
      (a, b) => b.consultation_number - a.consultation_number
    );
  };

  return (
    <AppShell breadcrumb="ACF Submissions" title="ACF Submissions">
      {!selectedGroup ? (
        /* Group Cards Grid */
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative w-64">
                <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-neutral-500" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search groups..."
                  className="w-full rounded-lg border border-gabay-border bg-gabay-card-muted py-2 pl-9 pr-3 text-xs font-medium text-[#0A0A0A] placeholder:text-neutral-500 focus:border-gabay-cyan focus:bg-white focus:outline-none"
                />
              </div>

              <select
                value={sectionFilter}
                onChange={(e) => setSectionFilter(e.target.value)}
                aria-label="Filter groups by section"
                className="rounded-lg border border-gabay-border bg-white px-3 py-2 text-xs font-semibold text-neutral-700"
              >
                <option value="ALL">All Sections</option>
                {availableSections.map((sec) => (
                  <option key={sec} value={sec}>
                    Section: {sec}
                  </option>
                ))}
              </select>
            </div>

            <span className="text-xs font-medium text-neutral-500">
              Click any group card to view weekly ACF submissions
            </span>
          </div>

          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {filteredGroups.map((g) => {
              const groupAcfs = getGroupAcfs(g.id);
              const verifiedCount = groupAcfs.filter(
                (a) => a.verification_status === "verified"
              ).length;
              const pendingCount = groupAcfs.filter(
                (a) => a.verification_status === "pending"
              ).length;

              return (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => setSelectedGroup(g)}
                  className="flex flex-col justify-between rounded-card border border-gabay-border bg-white p-5 text-left shadow-card transition hover:border-black hover:shadow-card-md"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <span className="rounded-full bg-gabay-black px-2.5 py-0.5 text-[10px] font-bold text-white">
                          {g.program}
                        </span>
                        <span className="rounded-full bg-gabay-card-muted px-2 py-0.5 text-[10px] font-semibold text-neutral-700">
                          {g.section || `${g.program}-4A`}
                        </span>
                      </div>
                      <StatusBadge status={g.term_status} />
                    </div>

                    <p className="mt-3 text-xs font-bold text-neutral-500">
                      {g.group_code}
                    </p>
                    <h3 className="mt-1 line-clamp-2 text-sm font-bold text-[#0A0A0A]">
                      {g.title || "Title Pending"}
                    </h3>
                    <p className="mt-2 text-xs text-neutral-500">
                      Adviser: {g.adviser_name || "Unassigned"}
                    </p>
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-gabay-border pt-3 text-xs">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-[#0A0A0A]">
                      <ClipboardCheck className="h-3.5 w-3.5 text-gabay-cyan" />
                      {groupAcfs.length} Submission(s)
                    </span>
                    <span className="text-[11px] font-semibold text-neutral-600">
                      {verifiedCount} verified · {pendingCount} pending
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        /* Selected Group Weekly ACF Submissions List */
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setSelectedGroup(null)}
              className="gabay-btn-light text-xs"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Group Cards
            </button>

            <div className="flex items-center gap-2">
              <span className="rounded-full bg-gabay-black px-2.5 py-0.5 text-[11px] font-bold text-white">
                {selectedGroup.program}
              </span>
              <span className="rounded-full bg-gabay-card-muted px-2.5 py-0.5 text-[11px] font-semibold text-neutral-700">
                {selectedGroup.section || `${selectedGroup.program}-4A`}
              </span>
            </div>
          </div>

          <section className="gabay-card p-6">
            <div className="border-b border-gabay-border pb-4">
              <p className="text-xs font-bold uppercase tracking-wider text-gabay-cyan">
                {selectedGroup.group_code}
              </p>
              <h2 className="mt-1 text-base font-bold text-[#0A0A0A]">
                {selectedGroup.title || "Title Pending"}
              </h2>
              <p className="mt-0.5 text-xs text-neutral-500">
                Adviser: {selectedGroup.adviser_name || "Unassigned"} ·{" "}
                {selectedGroup.current_term_label} · Weekly ACF Submission Log
              </p>
            </div>

            {(() => {
              const items = getGroupAcfs(selectedGroup.id);
              if (items.length === 0) {
                return (
                  <p className="mt-5 rounded-xl border border-dashed border-gabay-border bg-gabay-canvas p-8 text-center text-xs text-neutral-500">
                    No weekly ACF submissions recorded for{" "}
                    {selectedGroup.group_code} yet.
                  </p>
                );
              }
              return (
                <div className="mt-5 space-y-3">
                  {items.map((acf) => (
                    <article
                      key={acf.id}
                      className="rounded-xl border border-gabay-border bg-gabay-canvas p-4 transition hover:bg-white"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <span className="inline-flex items-center gap-1 rounded-full bg-gabay-black px-2.5 py-1 text-[11px] font-bold text-white">
                            <Calendar className="h-3 w-3" />
                            {weekLabelFromDate(
                              acf.consultation_date,
                              acf.consultation_number
                            )}
                          </span>
                          <span className="font-mono text-xs text-neutral-500">
                            {acf.consultation_date}
                          </span>
                        </div>
                        <StatusBadge status={acf.verification_status} />
                      </div>

                      <h3 className="mt-2.5 text-sm font-bold text-[#0A0A0A]">
                        {acf.topic_summary}
                      </h3>

                      <div className="mt-2 flex flex-wrap items-center gap-4 text-xs text-neutral-600">
                        <span className="inline-flex items-center gap-1.5">
                          <FileScan className="h-3.5 w-3.5 text-gabay-cobalt" />
                          {acf.file_name} (
                          {Math.round(acf.file_size_bytes / 1024)} KB)
                        </span>
                        <span>
                          Uploaded by:{" "}
                          <strong>{acf.uploaded_by_name || "Student"}</strong>
                        </span>
                        {acf.verified_by_name && (
                          <span className="inline-flex items-center gap-1 text-gabay-status-verified">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Verified by {acf.verified_by_name}
                          </span>
                        )}
                      </div>

                      {acf.verification_remarks && (
                        <p className="mt-2 rounded-lg border border-gabay-border bg-white px-3 py-2 text-xs italic text-neutral-600">
                          Adviser Remarks: “{acf.verification_remarks}”
                        </p>
                      )}
                    </article>
                  ))}
                </div>
              );
            })()}
          </section>
        </div>
      )}
    </AppShell>
  );
}
