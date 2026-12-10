"use client";

import { ChangeEvent, FormEvent, useEffect, useRef, useState } from "react";
import {
  CheckCircle2,
  Download,
  FileText,
  History,
  MessageSquare,
  Paperclip,
  Sparkles,
  Upload,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { StatusBadge } from "@/components/StatusBadge";
import { useAuth } from "@/hooks/useAuth";
import { api } from "@/lib/api";
import {
  getPreviewGroup,
  PREVIEW_FEEDBACK,
  PREVIEW_MANUSCRIPTS,
  runPreviewEvaluation,
} from "@/lib/preview-data";
import type {
  AdviserFeedback,
  EvaluationAnalyzeResponse,
  GroupDetail,
  ManuscriptVersion,
} from "@/lib/types";

const CHAPTER_SECTION_PRESETS = [
  { chapter: "Chapter 1", section: "Statement of the Problem" },
  { chapter: "Chapter 1", section: "Background of the Study" },
  { chapter: "Chapter 1", section: "Scope and Delimitations" },
  { chapter: "Chapter 2", section: "RRL" },
  { chapter: "Chapter 3", section: "Methodology" },
  { chapter: "Chapter 4", section: "Results and Discussion" },
];

const DEFAULT_SAMPLE_EXCERPT = `1.2 Statement of the Problem

General Objective:
This study aims to design and evaluate a deterministic relational indexing framework for academic thesis and capstone repositories that eliminates dense vector infrastructure overhead while preserving section-level retrieval accuracy.

Specific Objectives:
1. To formalize a structured chapter-and-section relational taxonomy tailored to BSCS thesis and BSIT capstone manuscript guidelines.
2. To implement a query execution pipeline capable of retrieving active rubric criteria in under 25 milliseconds across 50,000 manuscript records.
3. To empirically compare retrieval precision, latency, and memory footprint against baseline full-text indexing methods.`;

export default function StudentManuscriptEvaluatorPage() {
  const { groups, user, isPreviewMode, previewProgram } = useAuth();
  const groupId = groups[0]?.id;
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [activeTab, setActiveTab] = useState<"evaluator" | "versions">(
    "evaluator"
  );
  const [group, setGroup] = useState<GroupDetail>(() =>
    getPreviewGroup(previewProgram)
  );
  const [versions, setVersions] =
    useState<ManuscriptVersion[]>(PREVIEW_MANUSCRIPTS);
  const [selectedVersion, setSelectedVersion] =
    useState<ManuscriptVersion | null>(PREVIEW_MANUSCRIPTS[0]);
  const [feedbackMap, setFeedbackMap] =
    useState<Record<string, AdviserFeedback[]>>(PREVIEW_FEEDBACK);

  // Evaluator state (matches Figma Manuscript Evaluator 2-col layout)
  const [chapter, setChapter] = useState("Chapter 1");
  const [sectionType, setSectionType] = useState("Statement of the Problem");
  const [excerptText, setExcerptText] = useState(DEFAULT_SAMPLE_EXCERPT);
  const [attachedFile, setAttachedFile] = useState<File | null>(null);
  const [evaluating, setEvaluating] = useState(false);
  const [evalResult, setEvalResult] =
    useState<EvaluationAnalyzeResponse | null>(() =>
      runPreviewEvaluation({
        group_id: getPreviewGroup("BSCS").id,
        program: "BSCS",
        chapter: "Chapter 1",
        section_type: "Statement of the Problem",
        excerpt_text: DEFAULT_SAMPLE_EXCERPT,
      })
    );

  // Version Upload state
  const [uploadScope, setUploadScope] = useState("Chapters 1–3 (Revised)");
  const [uploadNotes, setUploadNotes] = useState("");
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (isPreviewMode || !groupId) {
      setGroup(getPreviewGroup(previewProgram));
      return;
    }
    Promise.all([api.getGroup(groupId), api.listManuscripts(groupId)])
      .then(([g, mvs]) => {
        setGroup(g);
        if (mvs.length > 0) {
          setVersions(mvs);
          setSelectedVersion(mvs[0]);
        }
      })
      .catch(() => {});
  }, [groupId, isPreviewMode, previewProgram]);

  useEffect(() => {
    if (isPreviewMode || !groupId || !selectedVersion) return;
    api
      .listFeedback(groupId, selectedVersion.id)
      .then((rows) =>
        setFeedbackMap((prev) => ({ ...prev, [selectedVersion.id]: rows }))
      )
      .catch(() => {});
  }, [groupId, isPreviewMode, selectedVersion]);

  const handleAttachmentPick = (e: ChangeEvent<HTMLInputElement>) => {
    const picked = e.target.files?.[0] ?? null;
    if (!picked) return;
    setAttachedFile(picked);
    setNotice(
      `Attached "${picked.name}". You can evaluate the pasted section or upload it as a new version in Version History.`
    );
  };

  const handleEvaluate = async () => {
    if (excerptText.trim().length < 10) {
      setNotice("Please paste at least 10 characters of a manuscript section.");
      return;
    }
    setEvaluating(true);
    setNotice(null);
    try {
      if (!isPreviewMode && groupId) {
        const res = await api.analyzeExcerpt({
          group_id: groupId,
          manuscript_version_id: selectedVersion?.id ?? null,
          program: group.program,
          term: group.current_term,
          chapter,
          section_type: sectionType,
          excerpt_text: excerptText,
        });
        setEvalResult(res);
      } else {
        // Simulates exact contract of POST /api/evaluations/analyze in preview mode
        const res = runPreviewEvaluation({
          group_id: group.id,
          manuscript_version_id: selectedVersion?.id ?? null,
          program: group.program,
          chapter,
          section_type: sectionType,
          excerpt_text: excerptText,
        });
        setEvalResult(res);
      }
    } catch (err) {
      setNotice(
        err instanceof Error ? err.message : "Evaluation request failed."
      );
    } finally {
      setEvaluating(false);
    }
  };

  const handleUploadVersion = async (e: FormEvent) => {
    e.preventDefault();
    if (!uploadFile) return;
    setUploading(true);
    setNotice(null);
    try {
      if (!isPreviewMode && groupId) {
        const fd = new FormData();
        fd.append("chapter_scope", uploadScope);
        if (uploadNotes) fd.append("submission_notes", uploadNotes);
        fd.append("file", uploadFile);
        const created = await api.uploadManuscript(groupId, fd);
        setVersions((prev) => [created, ...prev]);
        setSelectedVersion(created);
      } else {
        const nextVer =
          versions.reduce((max, v) => Math.max(max, v.version_number), 0) + 1;
        const created: ManuscriptVersion = {
          id: `mv-${Date.now()}`,
          group_id: group.id,
          term: group.current_term,
          version_number: nextVer,
          chapter_scope: uploadScope,
          file_name: uploadFile.name,
          storage_path: `${group.id}/${group.current_term}/v${nextVer}_${uploadFile.name}`,
          mime_type: uploadFile.type || "application/pdf",
          file_size_bytes: uploadFile.size || 512000,
          submission_notes: uploadNotes || null,
          status: "submitted",
          uploaded_by: user?.id ?? "preview",
          uploaded_by_name: user?.full_name ?? "Maria Reyes",
          feedback_count: 0,
          created_at: new Date().toISOString(),
        };
        setVersions((prev) => [created, ...prev]);
        setSelectedVersion(created);
      }
      setUploadFile(null);
      setUploadNotes("");
      setNotice("New manuscript draft version uploaded.");
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setUploading(false);
    }
  };

  const handleLoadExtractedFromDraft = async (version: ManuscriptVersion) => {
    setNotice(null);
    if (!isPreviewMode && groupId) {
      try {
        const res = await api.getManuscriptExtractedText(groupId, version.id);
        if (res.extracted_text) {
          setExcerptText(res.extracted_text);
          setActiveTab("evaluator");
          setNotice(
            `Loaded ${res.word_count} extracted words from v${res.version_number} (${res.file_name}).`
          );
          return;
        }
      } catch (err) {
        setNotice(
          err instanceof Error
            ? err.message
            : "Could not load extracted text from this version."
        );
        return;
      }
    }
    setActiveTab("evaluator");
    setNotice(
      `Loaded draft v${version.version_number} into the Standards Evaluator.`
    );
  };

  const handleDownloadVersion = async (version: ManuscriptVersion) => {
    if (!isPreviewMode && groupId) {
      try {
        const { url } = await api.getManuscriptDownloadUrl(groupId, version.id);
        window.open(url, "_blank", "noopener,noreferrer");
        return;
      } catch {
        // fall through to notice
      }
    }
    setNotice(
      `Preview Mode: "${version.file_name}" downloads via signed Supabase Storage URL once connected to FastAPI.`
    );
  };

  const activeFeedback = selectedVersion
    ? feedbackMap[selectedVersion.id] ?? []
    : [];

  const rightSlot = (
    <div className="inline-flex rounded-full border border-gabay-border bg-gabay-card-muted p-1">
      <button
        type="button"
        onClick={() => setActiveTab("evaluator")}
        className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
          activeTab === "evaluator"
            ? "bg-gabay-black text-white"
            : "text-neutral-600 hover:text-black"
        }`}
      >
        <Sparkles className="h-3.5 w-3.5" />
        Standards Evaluator
      </button>
      <button
        type="button"
        onClick={() => setActiveTab("versions")}
        className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
          activeTab === "versions"
            ? "bg-gabay-black text-white"
            : "text-neutral-600 hover:text-black"
        }`}
      >
        <History className="h-3.5 w-3.5" />
        Versions &amp; Adviser Comments ({versions.length})
      </button>
    </div>
  );

  return (
    <AppShell
      breadcrumb="Manuscript Evaluator"
      title="Manuscript Evaluator"
      rightSlot={rightSlot}
    >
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

      {activeTab === "evaluator" ? (
        /* EXACT FIGMA 2-COLUMN SPLIT: Left Document/Draft Panel + Right Stacked Feedback Cards */
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left Wide White Card (8 cols) */}
          <section className="gabay-card flex flex-col p-6 lg:col-span-8">
            {/* Deterministic SQL Rubric Selector Bar */}
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-gabay-border pb-4">
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={`${chapter}|${sectionType}`}
                  onChange={(e) => {
                    const [ch, sec] = e.target.value.split("|");
                    setChapter(ch);
                    setSectionType(sec);
                  }}
                  className="rounded-lg border border-gabay-border bg-gabay-card-muted px-3 py-2 text-xs font-semibold text-[#0A0A0A]"
                >
                  {CHAPTER_SECTION_PRESETS.map((p) => (
                    <option
                      key={`${p.chapter}|${p.section}`}
                      value={`${p.chapter}|${p.section}`}
                    >
                      {p.chapter} — {p.section}
                    </option>
                  ))}
                </select>
                <span className="rounded-full bg-gabay-black px-2.5 py-1 text-[11px] font-semibold text-white">
                  {group.program} Track
                </span>
              </div>

              <span className="text-[11px] font-medium text-neutral-500">
                Endpoint: <code>POST /api/evaluations/analyze</code>
              </span>
            </div>

            {/* Manuscript Draft / Excerpt Editor Surface */}
            <div className="flex-1 rounded-xl border border-gabay-border bg-[#FAFBFD] p-4">
              <div className="mb-2 flex items-center justify-between text-[11px] text-neutral-500">
                <span className="font-semibold text-neutral-700">
                  {attachedFile
                    ? `Attached Draft: ${attachedFile.name}`
                    : `Manuscript Section Draft (${chapter} · ${sectionType})`}
                </span>
                <span>
                  {excerptText.trim().split(/\s+/).filter(Boolean).length} words
                </span>
              </div>
              <textarea
                rows={15}
                value={excerptText}
                onChange={(e) => setExcerptText(e.target.value)}
                placeholder="Paste a chapter section from your manuscript or attach a .docx / .pdf file..."
                className="w-full resize-y bg-transparent text-sm leading-relaxed text-[#0A0A0A] focus:outline-none"
              />
            </div>

            {/* Hidden File Input for + Add Attachment */}
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.doc,.docx"
              onChange={handleAttachmentPick}
              className="hidden"
            />

            {/* Signature Figma Stacked Buttons: Bright Cyan "+ Add Attachment" + Dark Charcoal "Evaluate" */}
            <div className="mt-5 flex flex-col items-start gap-2.5">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="gabay-btn-cyan min-w-[165px] justify-center text-xs"
              >
                <Paperclip className="h-3.5 w-3.5" />+ Add Attachment
              </button>

              <button
                type="button"
                disabled={evaluating}
                onClick={() => void handleEvaluate()}
                className="gabay-btn-dark min-w-[120px] justify-center text-xs"
              >
                {evaluating ? "Evaluating..." : "Evaluate"}
              </button>
            </div>
          </section>

          {/* Right Stacked Structured Feedback Card Column (4 cols — Direct from Figma) */}
          <aside className="gabay-card flex flex-col p-5 lg:col-span-4">
            <div className="mb-4 flex items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-[#0A0A0A]">
                  Formative Feedback
                </h2>
                <p className="text-[11px] text-neutral-500">
                  {evalResult
                    ? `${evalResult.matched_standards_count} SQL standards matched · ${evalResult.model}`
                    : "Run evaluation to check criteria"}
                </p>
              </div>
              <StatusBadge label="Mock Qwen 2.5" tone="active" />
            </div>

            {evalResult && (
              <div className="mb-3 space-y-2">
                <p className="rounded-lg bg-gabay-canvas p-3 text-[11px] leading-relaxed text-neutral-600">
                  {evalResult.summary}
                </p>
                {evalResult.strengths.length > 0 && (
                  <div className="rounded-lg border border-emerald-200 bg-gabay-status-verified-bg/60 p-3 text-[11px]">
                    <p className="font-bold text-gabay-status-verified">
                      Strengths
                    </p>
                    <ul className="mt-1 list-disc space-y-0.5 pl-4 text-neutral-700">
                      {evalResult.strengths.map((s) => (
                        <li key={s}>{s}</li>
                      ))}
                    </ul>
                  </div>
                )}
                {evalResult.missing_elements.length > 0 && (
                  <div className="rounded-lg border border-amber-200 bg-gabay-status-pending-bg/60 p-3 text-[11px]">
                    <p className="font-bold text-gabay-status-pending">
                      Missing Elements
                    </p>
                    <ul className="mt-1 list-disc space-y-0.5 pl-4 text-neutral-700">
                      {evalResult.missing_elements.map((m) => (
                        <li key={m}>{m}</li>
                      ))}
                    </ul>
                  </div>
                )}
                {evalResult.alignment_notes.length > 0 && (
                  <div className="rounded-lg border border-gabay-border bg-white p-3 text-[11px]">
                    <p className="font-bold text-[#0A0A0A]">Alignment Notes</p>
                    <ul className="mt-1 list-disc space-y-0.5 pl-4 text-neutral-600">
                      {evalResult.alignment_notes.map((n) => (
                        <li key={n}>{n}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}

            <div className="flex-1 space-y-3 overflow-y-auto">
              {!evalResult || evalResult.findings.length === 0 ? (
                <div className="rounded-xl border border-dashed border-gabay-border bg-gabay-canvas p-6 text-center text-xs text-neutral-500">
                  Select a chapter &amp; section and click <strong>Evaluate</strong>{" "}
                  to fetch matching <code>research_standards</code> criteria.
                </div>
              ) : (
                evalResult.findings.map((finding) => (
                  <div
                    key={finding.standard_id}
                    className="rounded-xl border border-gabay-border bg-[#F7F8FA] p-4"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-xs font-bold text-[#0A0A0A]">
                        {finding.criterion}
                      </p>
                      <StatusBadge status={finding.status} />
                    </div>
                    <p className="mt-1.5 text-[11px] leading-relaxed text-neutral-600">
                      {finding.feedback}
                    </p>
                    <div className="mt-2.5 flex items-start gap-1.5 rounded-lg bg-white p-2.5 text-[11px] text-neutral-800 border border-gabay-border/70">
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-gabay-cyan" />
                      <span>{finding.suggested_action}</span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </aside>
        </div>
      ) : (
        /* Document Version Control & Adviser Comments View */
        <div className="space-y-6">
          {/* Upload Version Card */}
          <form
            onSubmit={handleUploadVersion}
            className="gabay-card grid gap-4 p-5 sm:grid-cols-12"
          >
            <div className="sm:col-span-3">
              <label className="text-xs font-semibold text-neutral-700">
                Chapter Scope
              </label>
              <input
                required
                value={uploadScope}
                onChange={(e) => setUploadScope(e.target.value)}
                className="gabay-input mt-1"
              />
            </div>
            <div className="sm:col-span-4">
              <label className="text-xs font-semibold text-neutral-700">
                Manuscript File (.docx / .pdf)
              </label>
              <input
                required
                type="file"
                accept=".pdf,.doc,.docx"
                onChange={(e) => setUploadFile(e.target.files?.[0] ?? null)}
                className="gabay-input mt-1 py-1.5"
              />
            </div>
            <div className="sm:col-span-3">
              <label className="text-xs font-semibold text-neutral-700">
                Revision Notes
              </label>
              <input
                value={uploadNotes}
                onChange={(e) => setUploadNotes(e.target.value)}
                placeholder="What changed in this draft?"
                className="gabay-input mt-1"
              />
            </div>
            <div className="flex items-end sm:col-span-2">
              <button
                type="submit"
                disabled={uploading || !uploadFile}
                className="gabay-btn-cyan w-full py-2.5 text-xs"
              >
                <Upload className="h-3.5 w-3.5" />
                {uploading ? "Uploading..." : "Upload Draft"}
              </button>
            </div>
          </form>

          {/* 2-Column Version History + Adviser Comments */}
          <div className="grid gap-6 lg:grid-cols-12">
            <section className="gabay-card p-5 lg:col-span-6">
              <h2 className="text-sm font-bold text-[#0A0A0A]">
                Document Version History ({group.current_term_label})
              </h2>
              <ul className="mt-4 space-y-3">
                {versions.map((v) => {
                  const active = selectedVersion?.id === v.id;
                  return (
                    <li
                      key={v.id}
                      onClick={() => setSelectedVersion(v)}
                      className={`cursor-pointer rounded-xl border p-4 transition ${
                        active
                          ? "border-gabay-cyan bg-[#F0FBFF]"
                          : "border-gabay-border bg-white hover:bg-gabay-canvas"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <FileText className="h-4 w-4 text-gabay-cobalt" />
                          <span className="text-sm font-bold text-[#0A0A0A]">
                            v{v.version_number} · {v.chapter_scope}
                          </span>
                        </div>
                        <StatusBadge status={v.status} />
                      </div>
                      <p className="mt-1 text-xs text-neutral-600">
                        {v.file_name} ({Math.round(v.file_size_bytes / 1024)} KB)
                      </p>
                      {v.submission_notes && (
                        <p className="mt-1 text-xs text-neutral-500">
                          {v.submission_notes}
                        </p>
                      )}
                      <div className="mt-3 flex items-center justify-between text-[11px] text-neutral-500">
                        <span>
                          Uploaded by {v.uploaded_by_name} ·{" "}
                          {new Date(v.created_at).toLocaleDateString()}
                        </span>
                        <div className="flex items-center gap-3">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              void handleLoadExtractedFromDraft(v);
                            }}
                            className="font-semibold text-gabay-cyan hover:underline"
                          >
                            Evaluate Draft
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              void handleDownloadVersion(v);
                            }}
                            className="inline-flex items-center gap-1 font-semibold text-gabay-link hover:underline"
                          >
                            <Download className="h-3.5 w-3.5" />
                            Download
                          </button>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>

            <section className="gabay-card p-5 lg:col-span-6">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-[#0A0A0A]">
                  Adviser Comments
                  {selectedVersion ? ` · v${selectedVersion.version_number}` : ""}
                </h2>
                <MessageSquare className="h-4 w-4 text-neutral-400" />
              </div>

              <div className="mt-4 space-y-3">
                {activeFeedback.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-gabay-border bg-gabay-canvas p-6 text-center text-xs text-neutral-500">
                    No adviser feedback posted on this draft version yet.
                  </p>
                ) : (
                  activeFeedback.map((fb) => (
                    <article
                      key={fb.id}
                      className="rounded-xl border border-gabay-border bg-gabay-canvas p-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-bold text-[#0A0A0A]">
                          {fb.adviser_name || "Adviser"}
                          {fb.chapter ? ` · ${fb.chapter}` : ""}
                          {fb.section_type ? ` / ${fb.section_type}` : ""}
                        </span>
                        <StatusBadge status={fb.decision} />
                      </div>
                      <p className="mt-2 text-xs leading-relaxed text-neutral-700">
                        {fb.comments}
                      </p>
                      <p className="mt-2 text-[10px] text-neutral-400">
                        {new Date(fb.created_at).toLocaleString()}
                      </p>
                    </article>
                  ))
                )}
              </div>
            </section>
          </div>
        </div>
      )}
    </AppShell>
  );
}
