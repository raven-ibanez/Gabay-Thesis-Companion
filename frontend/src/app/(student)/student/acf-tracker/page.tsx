"use client";

import { FormEvent, useEffect, useState } from "react";
import { Download, FileCheck2, Upload } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { StatusBadge } from "@/components/StatusBadge";
import { useAuth } from "@/hooks/useAuth";
import { api } from "@/lib/api";
import { getPreviewGroup, PREVIEW_ACFS } from "@/lib/preview-data";
import type { AcfRecord, GroupDetail } from "@/lib/types";

export default function StudentAcfTrackerPage() {
  const { groups, user, isPreviewMode, previewProgram } = useAuth();
  const groupId = groups[0]?.id;

  const [group, setGroup] = useState<GroupDetail>(() =>
    getPreviewGroup(previewProgram)
  );
  const [acfs, setAcfs] = useState<AcfRecord[]>(PREVIEW_ACFS);
  const [selectedAcf, setSelectedAcf] = useState<AcfRecord | null>(
    PREVIEW_ACFS[0]
  );

  // Upload Signed ACF Form
  const [consultationDate, setConsultationDate] = useState("2026-10-28");
  const [topicSummary, setTopicSummary] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (isPreviewMode || !groupId) {
      setGroup(getPreviewGroup(previewProgram));
      return;
    }
    Promise.all([api.getGroup(groupId), api.listAcfs(groupId)])
      .then(([g, rows]) => {
        setGroup(g);
        if (rows.length > 0) {
          setAcfs(rows);
          setSelectedAcf(rows[0]);
        }
      })
      .catch(() => {});
  }, [groupId, isPreviewMode, previewProgram]);

  const verifiedCount = acfs.filter(
    (a) => a.verification_status === "verified"
  ).length;
  const pendingCount = acfs.filter(
    (a) => a.verification_status === "pending"
  ).length;
  const returnedCount = acfs.filter(
    (a) => a.verification_status === "rejected"
  ).length;
  const compliancePct =
    acfs.length > 0 ? Math.round((verifiedCount / acfs.length) * 100) : 0;

  const handleUpload = async (e: FormEvent) => {
    e.preventDefault();
    if (!file || !topicSummary.trim()) return;
    setUploading(true);
    setNotice(null);
    try {
      if (!isPreviewMode && groupId) {
        const fd = new FormData();
        fd.append("consultation_date", consultationDate);
        fd.append("topic_summary", topicSummary.trim());
        fd.append("file", file);
        const created = await api.uploadAcf(groupId, fd);
        setAcfs((prev) => [created, ...prev]);
        setSelectedAcf(created);
      } else {
        const nextNum =
          acfs.reduce((m, a) => Math.max(m, a.consultation_number), 0) + 1;
        const created: AcfRecord = {
          id: `acf-${Date.now()}`,
          group_id: group.id,
          term: group.current_term,
          consultation_number: nextNum,
          consultation_date: consultationDate,
          topic_summary: topicSummary.trim(),
          file_name: file.name,
          storage_path: `${group.id}/${group.current_term}/acf_${nextNum}_${file.name}`,
          mime_type: file.type || "application/pdf",
          file_size_bytes: file.size || 420000,
          uploaded_by: user?.id ?? "preview",
          uploaded_by_name: user?.full_name ?? "Maria Reyes",
          verification_status: "pending",
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        };
        setAcfs((prev) => [created, ...prev]);
        setSelectedAcf(created);
      }
      setTopicSummary("");
      setFile(null);
      setNotice("Signed ACF scan uploaded and queued for adviser verification.");
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setUploading(false);
    }
  };

  const handleInspectScan = async (acf: AcfRecord) => {
    setSelectedAcf(acf);
    if (!isPreviewMode && groupId) {
      try {
        const { url } = await api.getAcfDownloadUrl(groupId, acf.id);
        window.open(url, "_blank", "noopener,noreferrer");
        return;
      } catch {
        // ignore in preview
      }
    }
  };

  const groupChip = (
    <span className="rounded-lg border border-gabay-border bg-white px-3.5 py-1.5 text-xs font-semibold text-neutral-700 shadow-card">
      {group.group_code.split("·")[0]?.trim() || "Group 1"}
    </span>
  );

  return (
    <AppShell
      breadcrumb="ACF tracker"
      title="ACF tracker"
      rightSlot={groupChip}
    >
      {notice && (
        <div className="mb-4 rounded-lg border border-gabay-cyan/40 bg-[#E0F7FE] px-4 py-2.5 text-xs font-medium text-[#0369A1]">
          {notice}
        </div>
      )}

      <div className="space-y-5">
        {/* ROW 1: 4 Stat Cards (Exact Figma student-acf tracker top row) */}
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-card bg-[#E5E7EB]/60 p-4">
            <p className="text-xs font-medium text-neutral-600">
              Total Consultations
            </p>
            <p className="mt-2 text-2xl font-bold text-[#0A0A0A]">
              {acfs.length}
            </p>
            <p className="mt-0.5 text-[11px] text-neutral-500">
              Target: 6 verified per term
            </p>
          </div>
          <div className="rounded-card bg-[#E5E7EB]/60 p-4">
            <p className="text-xs font-medium text-neutral-600">Verified</p>
            <p className="mt-2 text-2xl font-bold text-gabay-status-verified">
              {verifiedCount}
            </p>
            <p className="mt-0.5 text-[11px] text-neutral-500">
              {compliancePct}% verification rate
            </p>
          </div>
          <div className="rounded-card bg-[#E5E7EB]/60 p-4">
            <p className="text-xs font-medium text-neutral-600">
              Pending Review
            </p>
            <p className="mt-2 text-2xl font-bold text-gabay-status-pending">
              {pendingCount}
            </p>
            <p className="mt-0.5 text-[11px] text-neutral-500">
              Awaiting {group.adviser_name}
            </p>
          </div>
          <div className="rounded-card bg-[#E5E7EB]/60 p-4">
            <p className="text-xs font-medium text-neutral-600">
              Returned for Re-scan
            </p>
            <p className="mt-2 text-2xl font-bold text-gabay-status-returned">
              {returnedCount}
            </p>
            <p className="mt-0.5 text-[11px] text-neutral-500">
              Requires student action
            </p>
          </div>
        </section>

        {/* ROW 2: 2-Column Split (Left Wide Selected Log / Compliance + Right Upload Signed ACF) */}
        <div className="grid gap-5 lg:grid-cols-12">
          {/* Left Wide Panel (8 cols) */}
          <section className="gabay-card flex flex-col justify-between bg-[#E5E7EB]/45 p-6 lg:col-span-8">
            {selectedAcf ? (
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <FileCheck2 className="h-5 w-5 text-[#0A0A0A]" />
                    <h2 className="text-base font-bold text-[#0A0A0A]">
                      Consultation #{selectedAcf.consultation_number} Details
                    </h2>
                  </div>
                  <StatusBadge status={selectedAcf.verification_status} />
                </div>

                <p className="mt-3 text-sm font-medium text-[#0A0A0A]">
                  {selectedAcf.topic_summary}
                </p>

                <div className="mt-4 grid gap-3 rounded-xl bg-white p-4 text-xs sm:grid-cols-3 border border-gabay-border">
                  <div>
                    <span className="text-neutral-500">Consultation Date</span>
                    <p className="mt-0.5 font-semibold text-[#0A0A0A]">
                      {selectedAcf.consultation_date}
                    </p>
                  </div>
                  <div>
                    <span className="text-neutral-500">Scanned Document</span>
                    <p className="mt-0.5 truncate font-semibold text-[#0A0A0A]">
                      {selectedAcf.file_name}
                    </p>
                  </div>
                  <div>
                    <span className="text-neutral-500">Uploaded By</span>
                    <p className="mt-0.5 font-semibold text-[#0A0A0A]">
                      {selectedAcf.uploaded_by_name}
                    </p>
                  </div>
                </div>

                {selectedAcf.verification_remarks && (
                  <div className="mt-3 rounded-xl border border-gabay-border bg-white p-3.5 text-xs">
                    <span className="font-bold text-neutral-700">
                      Adviser Remarks ({selectedAcf.verified_by_name}):
                    </span>{" "}
                    <span className="text-neutral-600">
                      {selectedAcf.verification_remarks}
                    </span>
                  </div>
                )}
              </div>
            ) : (
              <p className="text-sm text-neutral-500">
                Select a consultation entry below to inspect details.
              </p>
            )}

            <div className="mt-5 flex items-center justify-between border-t border-neutral-300/60 pt-4">
              <div className="w-2/3">
                <div className="flex justify-between text-[11px] font-semibold text-neutral-600">
                  <span>Term ACF Verification Compliance</span>
                  <span>{compliancePct}%</span>
                </div>
                <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-white">
                  <div
                    style={{ width: `${compliancePct}%` }}
                    className="h-full rounded-full bg-gabay-cyan"
                  />
                </div>
              </div>
              {selectedAcf && (
                <button
                  type="button"
                  onClick={() => void handleInspectScan(selectedAcf)}
                  className="gabay-btn-light text-xs"
                >
                  <Download className="h-3.5 w-3.5" />
                  Preview Scan
                </button>
              )}
            </div>
          </section>

          {/* Right Upload Card (4 cols — Matches Figma upload dropzone + compact button) */}
          <section className="gabay-card p-5 lg:col-span-4">
            <h2 className="text-sm font-bold text-[#0A0A0A]">
              Upload Signed ACF
            </h2>
            <p className="mt-0.5 text-[11px] text-neutral-500">
              PDF, JPG, or PNG scan of your physically signed consultation form.
            </p>

            <form onSubmit={handleUpload} className="mt-3.5 space-y-3">
              <div>
                <label className="text-[11px] font-semibold text-neutral-600">
                  Consultation Date
                </label>
                <input
                  required
                  type="date"
                  value={consultationDate}
                  onChange={(e) => setConsultationDate(e.target.value)}
                  className="gabay-input mt-1 py-2 text-xs"
                />
              </div>

              <div>
                <label className="text-[11px] font-semibold text-neutral-600">
                  Topics Discussed
                </label>
                <input
                  required
                  value={topicSummary}
                  onChange={(e) => setTopicSummary(e.target.value)}
                  placeholder="e.g. Methodology benchmark validation"
                  className="gabay-input mt-1 py-2 text-xs"
                />
              </div>

              <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-neutral-300 bg-gabay-card-muted px-4 py-5 text-center transition hover:border-gabay-cyan">
                <Upload className="h-5 w-5 text-neutral-500" />
                <span className="mt-1.5 text-xs font-semibold text-neutral-700">
                  {file ? file.name : "Choose scanned ACF file"}
                </span>
                <span className="mt-0.5 text-[10px] text-neutral-400">
                  Max 10 MB · PDF / JPG / PNG
                </span>
                <input
                  required
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png,.webp"
                  onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                  className="hidden"
                />
              </label>

              <button
                type="submit"
                disabled={uploading || !file}
                className="gabay-btn-dark w-full text-xs"
              >
                {uploading ? "Uploading..." : "Submit ACF"}
              </button>
            </form>
          </section>
        </div>

        {/* ROW 3: Consultation History Table (Exact Figma student-acf tracker bottom card) */}
        <section className="gabay-card p-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-bold text-[#0A0A0A]">
              Consultation history
            </h2>
            <span className="text-xs font-semibold text-gabay-link">
              View all {acfs.length} logs
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-gabay-card-muted text-neutral-600">
                  <th className="rounded-l-lg px-4 py-2.5 font-semibold">
                    Consultation
                  </th>
                  <th className="px-4 py-2.5 font-semibold">Date</th>
                  <th className="px-4 py-2.5 font-semibold">Topic Summary</th>
                  <th className="px-4 py-2.5 font-semibold">Status</th>
                  <th className="rounded-r-lg px-4 py-2.5 text-right font-semibold">
                    Action
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gabay-border">
                {acfs.map((acf) => {
                  const isReturned = acf.verification_status === "rejected";
                  return (
                    <tr
                      key={acf.id}
                      onClick={() => setSelectedAcf(acf)}
                      className={`cursor-pointer transition hover:bg-gabay-canvas ${
                        selectedAcf?.id === acf.id ? "bg-gabay-canvas/80" : ""
                      }`}
                    >
                      <td className="px-4 py-3.5 font-bold text-[#0A0A0A]">
                        ACF #{acf.consultation_number}
                      </td>
                      <td className="px-4 py-3.5 text-neutral-600">
                        {acf.consultation_date}
                      </td>
                      <td className="max-w-md truncate px-4 py-3.5 text-neutral-700">
                        {acf.topic_summary}
                      </td>
                      <td className="px-4 py-3.5">
                        <StatusBadge
                          status={acf.verification_status}
                          variant="text"
                        />
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            void handleInspectScan(acf);
                          }}
                          className="font-semibold text-gabay-link hover:underline"
                        >
                          {isReturned ? "Revise" : "View log"}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </AppShell>
  );
}
