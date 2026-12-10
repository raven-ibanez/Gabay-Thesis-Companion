"use client";

import { useEffect, useState } from "react";
import {
  CheckCircle2,
  Download,
  FileScan,
  XCircle,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { StatusBadge } from "@/components/StatusBadge";
import { useAuth } from "@/hooks/useAuth";
import { api } from "@/lib/api";
import {
  PREVIEW_ADVISER_ACF_QUEUE,
  type AdviserAcfQueueItem,
} from "@/lib/preview-portal-data";
import type { AcfVerificationStatus } from "@/lib/types";

export default function AdviserAcfVerificationPage() {
  const { user, isPreviewMode } = useAuth();
  const [queue, setQueue] = useState<AdviserAcfQueueItem[]>(
    PREVIEW_ADVISER_ACF_QUEUE
  );
  const [filter, setFilter] = useState<"all" | AcfVerificationStatus>("all");
  const [selected, setSelected] = useState<AdviserAcfQueueItem | null>(
    PREVIEW_ADVISER_ACF_QUEUE[0]
  );
  const [remarks, setRemarks] = useState("");
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (isPreviewMode) return;
    api
      .listGroups()
      .then(async (groups) => {
        const nested = await Promise.all(
          groups.map(async (g) => {
            const acfs = await api.listAcfs(g.id);
            return acfs.map((a) => ({
              ...a,
              group_code: g.group_code,
              group_title: g.title,
              program: g.program,
            }));
          })
        );
        const flat = nested.flat();
        setQueue(flat);
        setSelected(flat[0] ?? null);
      })
      .catch(() => {});
  }, [isPreviewMode]);

  const handleOpenScan = async (item: AdviserAcfQueueItem) => {
    if (!isPreviewMode) {
      try {
        const { url } = await api.getAcfDownloadUrl(item.group_id, item.id);
        window.open(url, "_blank", "noopener,noreferrer");
        return;
      } catch (err) {
        setNotice(
          err instanceof Error ? err.message : "Failed to load signed scan URL."
        );
        return;
      }
    }
    setNotice(
      `Signed Storage URL ready for ${item.file_name} (bucket: acfs).`
    );
  };

  const visibleQueue =
    filter === "all"
      ? queue
      : queue.filter((a) => a.verification_status === filter);

  const historyItems = queue.filter((a) => a.verification_status !== "pending");

  const handleDecision = async (
    item: AdviserAcfQueueItem,
    decision: "verified" | "rejected"
  ) => {
    setNotice(null);
    if (!isPreviewMode) {
      await api
        .verifyAcf(item.group_id, item.id, {
          verification_status: decision,
          verification_remarks: remarks.trim() || undefined,
        })
        .catch(() => {});
    }

    const updatedItem: AdviserAcfQueueItem = {
      ...item,
      verification_status: decision,
      verified_by: user?.id ?? "adviser",
      verified_by_name: user?.full_name ?? "Dr. Elena Santos",
      verified_at: new Date().toISOString(),
      verification_remarks:
        remarks.trim() ||
        (decision === "verified"
          ? "Digitally verified complete signed consultation form."
          : "Returned for clearer scan / missing signature."),
    };

    setQueue((prev) =>
      prev.map((row) => (row.id === item.id ? updatedItem : row))
    );
    setSelected(updatedItem);
    setRemarks("");
    setNotice(
      decision === "verified"
        ? `ACF #${item.consultation_number} (${item.group_code}) verified.`
        : `ACF #${item.consultation_number} (${item.group_code}) returned to students for re-scan.`
    );
  };

  return (
    <AppShell breadcrumb="ACF Verification" title="ACF Verification">
      {notice && (
        <div className="mb-4 flex items-center justify-between rounded-lg border border-gabay-cyan/40 bg-[#E0F7FE] px-4 py-2.5 text-xs font-medium text-[#0369A1]">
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

      {/* EXACT FIGMA 2-COLUMN SPLIT: Left "Manage ACF" + Right "Consultation History" */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left Card: Manage ACF Queue & Scan Preview Inspector (7 cols) */}
        <section className="gabay-card flex flex-col p-6 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold text-[#0A0A0A]">Manage ACF</h2>
            <span className="text-xs font-semibold text-gabay-link">
              View all {queue.length} logs
            </span>
          </div>

          {/* Filter Bar */}
          <div className="mt-4 flex flex-wrap gap-1.5">
            {(
              [
                { key: "all", label: "All" },
                { key: "pending", label: "Pending" },
                { key: "rejected", label: "Returned" },
                { key: "verified", label: "Verified" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setFilter(tab.key)}
                className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                  filter === tab.key
                    ? "bg-gabay-black text-white"
                    : "bg-gabay-card-muted text-neutral-600 hover:text-black"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Queue Table (Matches Figma Status Colors: Pending Amber / Returned Red / Verified Green + View log/Revise blue links) */}
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-gabay-card-muted text-neutral-600">
                  <th className="rounded-l-lg px-3.5 py-2.5 font-semibold">
                    Group &amp; ACF
                  </th>
                  <th className="px-3.5 py-2.5 font-semibold">Date</th>
                  <th className="px-3.5 py-2.5 font-semibold">Status</th>
                  <th className="rounded-r-lg px-3.5 py-2.5 text-right font-semibold">
                    Action
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gabay-border">
                {visibleQueue.map((item) => (
                  <tr
                    key={item.id}
                    onClick={() => setSelected(item)}
                    className={`cursor-pointer transition hover:bg-gabay-canvas ${
                      selected?.id === item.id ? "bg-gabay-canvas" : ""
                    }`}
                  >
                    <td className="px-3.5 py-3">
                      <p className="font-bold text-[#0A0A0A]">
                        {item.group_code.split("·")[0]?.trim()} · ACF #
                        {item.consultation_number}
                      </p>
                      <p className="max-w-xs truncate text-[11px] text-neutral-500">
                        {item.topic_summary}
                      </p>
                    </td>
                    <td className="px-3.5 py-3 text-neutral-600">
                      {item.consultation_date}
                    </td>
                    <td className="px-3.5 py-3">
                      <StatusBadge
                        status={item.verification_status}
                        variant="text"
                      />
                    </td>
                    <td className="px-3.5 py-3 text-right">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelected(item);
                        }}
                        className="font-semibold text-gabay-link hover:underline"
                      >
                        {item.verification_status === "rejected"
                          ? "Revise"
                          : "View log"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Interactive Digital Scan Preview + Approve / Reject Box */}
          {selected && (
            <div className="mt-6 rounded-xl border border-gabay-border bg-gabay-canvas p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <FileScan className="h-4 w-4 text-gabay-cobalt" />
                  <h3 className="text-sm font-bold text-[#0A0A0A]">
                    Scan Preview · {selected.group_code.split("·")[0]?.trim()}{" "}
                    ACF #{selected.consultation_number}
                  </h3>
                </div>
                <StatusBadge status={selected.verification_status} />
              </div>

              {/* Simulated Document Scan Preview Frame */}
              <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed border-neutral-300 bg-white p-4">
                <div>
                  <p className="text-xs font-bold text-[#0A0A0A]">
                    {selected.file_name}
                  </p>
                  <p className="mt-0.5 text-[11px] text-neutral-500">
                    Topic: {selected.topic_summary}
                  </p>
                  <p className="mt-0.5 text-[11px] text-neutral-500">
                    Uploaded by {selected.uploaded_by_name} on{" "}
                    {selected.consultation_date} ·{" "}
                    {Math.round(selected.file_size_bytes / 1024)} KB
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void handleOpenScan(selected)}
                  className="gabay-btn-light text-xs"
                >
                  <Download className="h-3.5 w-3.5" />
                  Open Full Scan
                </button>
              </div>

              <div className="mt-3 space-y-2.5">
                <input
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                  placeholder="Optional adviser verification remarks (required when returning for re-scan)..."
                  className="gabay-input bg-white text-xs"
                />
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => void handleDecision(selected, "verified")}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-gabay-status-verified px-4 py-2 text-xs font-semibold text-white shadow-btn-sm transition hover:bg-emerald-800"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Approve &amp; Verify ACF
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDecision(selected, "rejected")}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-gabay-status-returned px-4 py-2 text-xs font-semibold text-white shadow-btn-sm transition hover:bg-red-800"
                  >
                    <XCircle className="h-3.5 w-3.5" />
                    Reject / Return
                  </button>
                </div>
              </div>
            </div>
          )}
        </section>

        {/* Right Card: Consultation History Stacked Cards (5 cols — Direct from Figma) */}
        <aside className="gabay-card p-6 lg:col-span-5">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-[#0A0A0A]">
              Consultation History
            </h2>
            <span className="text-xs font-semibold text-gabay-link">
              View all {historyItems.length} logs
            </span>
          </div>

          <div className="mt-4 space-y-3">
            {historyItems.map((item) => (
              <div
                key={item.id}
                onClick={() => setSelected(item)}
                className="cursor-pointer rounded-xl bg-[#E5E7EB]/60 p-4 transition hover:bg-[#E5E7EB]"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#0A0A0A]">
                    {item.group_code.split("·")[0]?.trim()} · ACF #
                    {item.consultation_number}
                  </span>
                  <StatusBadge status={item.verification_status} />
                </div>
                <p className="mt-1.5 text-xs text-neutral-700">
                  {item.topic_summary}
                </p>
                {item.verification_remarks && (
                  <p className="mt-1.5 text-[11px] italic text-neutral-600">
                    “{item.verification_remarks}”
                  </p>
                )}
                <p className="mt-2 text-[10px] text-neutral-500">
                  {item.consultation_date} · Reviewed by{" "}
                  {item.verified_by_name || user?.full_name}
                </p>
              </div>
            ))}
          </div>
        </aside>
      </div>
    </AppShell>
  );
}
