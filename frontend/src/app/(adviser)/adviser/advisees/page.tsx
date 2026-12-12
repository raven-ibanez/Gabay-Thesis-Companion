"use client";

import { FormEvent, useEffect, useState } from "react";
import {
  BellRing,
  CheckCircle2,
  ChevronRight,
  Download,
  FileText,
  MessageSquarePlus,
  NotebookPen,
  RotateCcw,
  ShieldCheck,
  X,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { StatusBadge } from "@/components/StatusBadge";
import { useAuth } from "@/hooks/useAuth";
import { api } from "@/lib/api";
import { usePortalStore } from "@/lib/portal-store";
import {
  PREVIEW_GROUP_ANALYTICS_LIST,
  PREVIEW_GROUP_MANUSCRIPTS,
  PREVIEW_GROUPS_CATALOG,
} from "@/lib/preview-portal-data";
import {
  PREVIEW_FEEDBACK,
  PREVIEW_OBSERVATIONS,
} from "@/lib/preview-data";
import type {
  AdviseeObservation,
  AdviserFeedback,
  AttendanceStatus,
  FeedbackDecision,
  GroupDetail,
  ManuscriptVersion,
} from "@/lib/types";

export default function AdviserMyAdviseesPage() {
  const { user, isPreviewMode } = useAuth();
  const { sharedTasks, pushNotification } = usePortalStore();

  const initialGroups = PREVIEW_GROUPS_CATALOG.filter(
    (g) => g.adviser_id === PREVIEW_GROUPS_CATALOG[0].adviser_id
  );
  const [groups, setGroups] = useState<GroupDetail[]>(initialGroups);
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [carouselOffset, setCarouselOffset] = useState(0);
  const [reviewModalItem, setReviewModalItem] = useState<{
    title: string;
    subtitle: string;
  } | null>(null);

  const selectedGroup = groups[selectedIdx] ?? groups[0];

  const [manuscriptsMap, setManuscriptsMap] = useState<
    Record<string, ManuscriptVersion[]>
  >(PREVIEW_GROUP_MANUSCRIPTS);
  const [feedbackMap, setFeedbackMap] =
    useState<Record<string, AdviserFeedback[]>>(PREVIEW_FEEDBACK);
  const [observationsMap, setObservationsMap] = useState<
    Record<string, AdviseeObservation[]>
  >({
    [initialGroups[0].id]: PREVIEW_OBSERVATIONS,
  });

  // Manuscript Feedback Form
  const [fbChapter, setFbChapter] = useState("Chapter 1");
  const [fbSection, setFbSection] = useState("Statement of the Problem");
  const [fbDecision, setFbDecision] = useState<FeedbackDecision>("comment");
  const [fbComments, setFbComments] = useState("");
  const [endorseRemarks, setEndorseRemarks] = useState("");
  const [notice, setNotice] = useState<string | null>(null);

  // Weekly Advisee Observation Logger
  const [obsWeek, setObsWeek] = useState(7);
  const [obsAttendance, setObsAttendance] =
    useState<AttendanceStatus>("present");
  const [obsRating, setObsRating] = useState(4);
  const [obsNotes, setObsNotes] = useState("");
  const [obsActions, setObsActions] = useState("");

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const gid = params.get("group");
    if (gid) {
      const idx = groups.findIndex((g) => g.id === gid);
      if (idx >= 0) setSelectedIdx(idx);
    }
  }, [groups]);

  useEffect(() => {
    if (isPreviewMode) return;
    api
      .listGroups()
      .then((gs) => {
        if (gs.length > 0) setGroups(gs);
      })
      .catch(() => {});
  }, [isPreviewMode]);

  useEffect(() => {
    if (isPreviewMode || !selectedGroup) return;
    Promise.all([
      api.listManuscripts(selectedGroup.id),
      api.listObservations(selectedGroup.id),
    ])
      .then(([mvs, obs]) => {
        setManuscriptsMap((prev) => ({ ...prev, [selectedGroup.id]: mvs }));
        setObservationsMap((prev) => ({ ...prev, [selectedGroup.id]: obs }));
        if (mvs[0]) {
          api
            .listFeedback(selectedGroup.id, mvs[0].id)
            .then((fbs) =>
              setFeedbackMap((prev) => ({ ...prev, [mvs[0].id]: fbs }))
            )
            .catch(() => {});
        }
      })
      .catch(() => {});
  }, [isPreviewMode, selectedGroup?.id]);

  if (!selectedGroup) return null;

  const groupManuscripts = manuscriptsMap[selectedGroup.id] ?? [];
  const latestVersion = groupManuscripts[0] ?? null;
  const versionFeedback = latestVersion
    ? feedbackMap[latestVersion.id] ?? []
    : [];
  const groupObservations = observationsMap[selectedGroup.id] ?? [];

  const hasMoreThanFourGroups = groups.length > 4;
  const visibleGroupCards = hasMoreThanFourGroups
    ? groups.slice(carouselOffset, carouselOffset + 4)
    : groups;

  const handleCycleNext = () => {
    const nextIdx = (selectedIdx + 1) % groups.length;
    setSelectedIdx(nextIdx);
    if (hasMoreThanFourGroups) {
      setCarouselOffset((prev) =>
        prev + 4 >= groups.length ? 0 : prev + 1
      );
    }
  };

  const handleEndorseToggle = async () => {
    setNotice(null);
    const isEndorsed = selectedGroup.term_status === "endorsed_for_defense";

    if (isEndorsed) {
      const reason =
        endorseRemarks.trim() ||
        "Revisions requested before defense panel endorsement.";
      if (!isPreviewMode) {
        await api.revokeEndorsement(selectedGroup.id, reason);
      }
      setGroups((prev) =>
        prev.map((g) =>
          g.id === selectedGroup.id
            ? {
                ...g,
                term_status: "in_progress",
                term_status_label: "In Progress",
                endorsed_at: null,
              }
            : g
        )
      );
      setEndorseRemarks("");
      setNotice(
        `Endorsement revoked for ${selectedGroup.group_code}. Status returned to In Progress.`
      );
    } else {
      if (!isPreviewMode) {
        await api.endorseGroup(
          selectedGroup.id,
          endorseRemarks.trim() || undefined
        );
      }
      setGroups((prev) =>
        prev.map((g) =>
          g.id === selectedGroup.id
            ? {
                ...g,
                term_status: "endorsed_for_defense",
                term_status_label: "Endorsed / Ready for Defense",
                endorsed_at: new Date().toISOString(),
              }
            : g
        )
      );
      setEndorseRemarks("");
      setNotice(
        `${selectedGroup.group_code} marked Endorsed / Ready for Defense within ${selectedGroup.current_term_label}. Coordinator can now verify post-defense clearance.`
      );
    }
  };

  const handlePostFeedback = async (e: FormEvent) => {
    e.preventDefault();
    if (!latestVersion || !fbComments.trim()) return;
    setNotice(null);

    let created: AdviserFeedback;
    if (!isPreviewMode) {
      created = await api.createFeedback(selectedGroup.id, latestVersion.id, {
        chapter: fbChapter,
        section_type: fbSection,
        decision: fbDecision,
        comments: fbComments.trim(),
      });
    } else {
      created = {
        id: `fb-${Date.now()}`,
        manuscript_version_id: latestVersion.id,
        group_id: selectedGroup.id,
        adviser_id: user?.id ?? "adviser",
        adviser_name: user?.full_name ?? "Dr. Elena Santos",
        chapter: fbChapter,
        section_type: fbSection,
        decision: fbDecision,
        comments: fbComments.trim(),
        is_resolved: false,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
    }

    setFeedbackMap((prev) => ({
      ...prev,
      [latestVersion.id]: [created, ...(prev[latestVersion.id] ?? [])],
    }));

    if (fbDecision === "approved") {
      setManuscriptsMap((prev) => ({
        ...prev,
        [selectedGroup.id]: (prev[selectedGroup.id] ?? []).map((v) =>
          v.id === latestVersion.id ? { ...v, status: "approved" } : v
        ),
      }));
    } else if (
      fbDecision === "minor_revision" ||
      fbDecision === "major_revision"
    ) {
      setManuscriptsMap((prev) => ({
        ...prev,
        [selectedGroup.id]: (prev[selectedGroup.id] ?? []).map((v) =>
          v.id === latestVersion.id ? { ...v, status: "revision_required" } : v
        ),
      }));
    }

    setFbComments("");
    setNotice(`Direct adviser feedback posted on v${latestVersion.version_number}.`);
  };

  const handleLogObservation = async (e: FormEvent) => {
    e.preventDefault();
    if (!obsNotes.trim()) return;
    setNotice(null);

    let created: AdviseeObservation;
    if (!isPreviewMode) {
      created = await api.createObservation(selectedGroup.id, {
        week_number: obsWeek,
        attendance_status: obsAttendance,
        progress_rating: obsRating,
        notes: obsNotes.trim(),
        action_items: obsActions.trim() || undefined,
      });
    } else {
      created = {
        id: `obs-${Date.now()}`,
        group_id: selectedGroup.id,
        adviser_id: user?.id ?? "adviser",
        adviser_name: user?.full_name ?? "Dr. Elena Santos",
        term: selectedGroup.current_term,
        week_number: obsWeek,
        observation_date: new Date().toISOString().slice(0, 10),
        attendance_status: obsAttendance,
        progress_rating: obsRating,
        notes: obsNotes.trim(),
        action_items: obsActions.trim() || null,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
    }

    setObservationsMap((prev) => ({
      ...prev,
      [selectedGroup.id]: [created, ...(prev[selectedGroup.id] ?? [])],
    }));
    setObsNotes("");
    setObsActions("");
    setNotice(
      `Week ${obsWeek} advisee observation logged for ${selectedGroup.group_code}.`
    );
  };

  return (
    <AppShell breadcrumb="My advisees" title="My advisees">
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

      <div className="space-y-5">
        {/* ROW 1: 4 Summary KPI Strip (Direct from Figma My advisees) */}
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-card bg-[#E5E7EB]/60 p-4">
            <p className="text-xs font-medium text-neutral-600">
              My Advisee Groups
            </p>
            <p className="mt-1.5 text-2xl font-bold text-[#0A0A0A]">
              {groups.length}
            </p>
          </div>
          <div className="rounded-card bg-[#E5E7EB]/60 p-4">
            <p className="text-xs font-medium text-neutral-600">BSCS Groups</p>
            <p className="mt-1.5 text-2xl font-bold text-[#0A0A0A]">
              {groups.filter((g) => g.program === "BSCS").length}
            </p>
          </div>
          <div className="rounded-card bg-[#E5E7EB]/60 p-4">
            <p className="text-xs font-medium text-neutral-600">BSIT Groups</p>
            <p className="mt-1.5 text-2xl font-bold text-[#0A0A0A]">
              {groups.filter((g) => g.program === "BSIT").length}
            </p>
          </div>
          <div className="rounded-card bg-[#E5E7EB]/60 p-4">
            <p className="text-xs font-medium text-neutral-600">
              Endorsed / Ready
            </p>
            <p className="mt-1.5 text-2xl font-bold text-gabay-status-verified">
              {
                groups.filter((g) => g.term_status === "endorsed_for_defense")
                  .length
              }
            </p>
          </div>
        </section>

        {/* ROW 2: Advisee Group Cards (Button only appears when adviser has > 4 groups) */}
        <section className="relative">
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            {visibleGroupCards.map((g) => {
              const idx = groups.findIndex((item) => item.id === g.id);
              const isSelected = idx === selectedIdx;
              const stats = PREVIEW_GROUP_ANALYTICS_LIST.find(
                (a) => a.group_id === g.id
              );
              return (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => setSelectedIdx(idx)}
                  className={`rounded-card border p-5 text-left transition ${
                    isSelected
                      ? "border-black bg-white shadow-card-md ring-2 ring-gabay-cyan/30"
                      : "border-gabay-border bg-[#E5E7EB]/50 hover:bg-white"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-full bg-gabay-black px-2.5 py-0.5 text-[10px] font-bold text-white">
                      {g.program}
                    </span>
                    <StatusBadge status={g.term_status} />
                  </div>
                  <p className="mt-3 text-xs font-bold text-neutral-500">
                    {g.group_code}
                  </p>
                  <h3 className="mt-1 line-clamp-2 text-sm font-bold text-[#0A0A0A]">
                    {g.title || "Title Pending"}
                  </h3>
                  <p className="mt-1.5 truncate text-[11px] text-neutral-500">
                    {g.members.length > 0
                      ? g.members.map((m) => m.full_name).join(", ")
                      : "No members assigned"}
                  </p>
                  <div className="mt-3 flex items-center justify-between border-t border-gabay-border pt-3 text-[11px] text-neutral-600">
                    <span className="font-semibold">
                      {g.current_term_label}
                    </span>
                    <span>
                      Gantt: {stats?.milestones.average_progress_percent ?? 0}%
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Floating Black Circular ">" Control — only rendered if adviser has more than 4 groups */}
          {hasMoreThanFourGroups && (
            <button
              type="button"
              onClick={handleCycleNext}
              title="Next Advisee Group"
              className="absolute -right-3 top-1/2 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-gabay-black text-white shadow-pill transition hover:scale-105 md:flex"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          )}
        </section>

        {/* ROW 3: 2-Column Split (Left Wide Manuscript Review & Endorsement + Right Observation Logger) */}
        <div className="grid gap-5 lg:grid-cols-12">
          {/* Left Wide Panel (8 cols): Group Completed Tasks & Submissions Notifications */}
          <section className="gabay-card p-6 lg:col-span-8">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-gabay-border pb-4">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-gabay-cyan">
                  Selected Advisee · {selectedGroup.group_code}
                </p>
                <h2 className="mt-1 text-base font-bold text-[#0A0A0A]">
                  Completed Tasks &amp; Submission Notifications
                </h2>
                <p className="mt-0.5 text-xs text-neutral-500">
                  Click any finished deliverable or submission to write review
                  notes ({selectedGroup.current_term_label})
                </p>
              </div>
              <StatusBadge status={selectedGroup.term_status} />
            </div>

            {/* Completed Group Tasks & Draft Notifications */}
            <div className="mt-4 space-y-2.5">
              {sharedTasks
                .filter(
                  (t) =>
                    t.status === "done" &&
                    (t.group_id === selectedGroup.id ||
                      selectedGroup.id === PREVIEW_GROUPS_CATALOG[0].id)
                )
                .map((doneTask) => (
                  <button
                    key={doneTask.id}
                    type="button"
                    onClick={() =>
                      setReviewModalItem({
                        title: doneTask.title,
                        subtitle: `Completed by ${doneTask.assigned_to_name || "Group"} · Week ${doneTask.week_number}`,
                      })
                    }
                    className="flex w-full items-center justify-between gap-3 rounded-xl border border-gabay-border bg-gabay-canvas p-3.5 text-left transition hover:border-gabay-cyan hover:bg-white"
                  >
                    <div className="flex min-w-0 items-start gap-2.5">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-gabay-status-verified" />
                      <div className="min-w-0">
                        <p className="truncate text-xs font-bold text-[#0A0A0A]">
                          Task Done: {doneTask.title}
                        </p>
                        <p className="mt-0.5 truncate text-[11px] text-neutral-500">
                          {doneTask.assigned_to_name || "Group member"} · Week{" "}
                          {doneTask.week_number}
                          {doneTask.description ? ` · ${doneTask.description}` : ""}
                        </p>
                      </div>
                    </div>
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-gabay-black px-2.5 py-1 text-[11px] font-semibold text-white">
                      <MessageSquarePlus className="h-3 w-3" />
                      Write Notes
                    </span>
                  </button>
                ))}

              {latestVersion && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-gabay-cyan/40 bg-[#F0FAFE] p-3.5">
                  <button
                    type="button"
                    onClick={() =>
                      setReviewModalItem({
                        title: `v${latestVersion.version_number} · ${latestVersion.chapter_scope}`,
                        subtitle: `${latestVersion.file_name} · Uploaded by ${latestVersion.uploaded_by_name}`,
                      })
                    }
                    className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                  >
                    <BellRing className="h-4 w-4 shrink-0 text-gabay-cyan" />
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-[#0A0A0A]">
                        Manuscript Submitted: v{latestVersion.version_number} ·{" "}
                        {latestVersion.chapter_scope}
                      </p>
                      <p className="truncate text-[11px] text-neutral-500">
                        {latestVersion.file_name} · Click to open review &amp;
                        notes popup
                      </p>
                    </div>
                  </button>
                  <div className="flex items-center gap-2">
                    <StatusBadge status={latestVersion.status} />
                    <button
                      type="button"
                      onClick={async () => {
                        if (!isPreviewMode) {
                          try {
                            const { url } = await api.getManuscriptDownloadUrl(
                              selectedGroup.id,
                              latestVersion.id
                            );
                            window.open(url, "_blank", "noopener,noreferrer");
                            return;
                          } catch (err) {
                            setNotice(
                              err instanceof Error
                                ? err.message
                                : "Failed to generate signed download URL."
                            );
                            return;
                          }
                        }
                        setNotice(
                          `Opening signed download for ${latestVersion.file_name}`
                        );
                      }}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-gabay-link hover:underline"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Download
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Posted Feedback Notes History */}
            <div className="mt-5 border-t border-gabay-border pt-4">
              <div className="mb-3 flex items-center justify-between">
                <p className="text-xs font-bold uppercase tracking-wider text-neutral-500">
                  Adviser Notes &amp; Endorsement ({versionFeedback.length})
                </p>
                <button
                  type="button"
                  onClick={() =>
                    setReviewModalItem({
                      title: `${selectedGroup.group_code} — General Consultation Review`,
                      subtitle: `Current Term: ${selectedGroup.current_term_label}`,
                    })
                  }
                  className="inline-flex items-center gap-1 text-xs font-semibold text-gabay-link hover:underline"
                >
                  <MessageSquarePlus className="h-3.5 w-3.5" />
                  Write Note / Endorse
                </button>
              </div>
              {versionFeedback.length === 0 ? (
                <p className="rounded-xl border border-dashed border-gabay-border bg-gabay-canvas p-5 text-center text-xs text-neutral-500">
                  No notes posted for this group yet. Click a task notification
                  above to write notes.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {versionFeedback.map((fb) => (
                    <div
                      key={fb.id}
                      className="rounded-xl border border-gabay-border bg-white p-3.5 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-[#0A0A0A]">
                          {fb.chapter || "General"}
                          {fb.section_type ? ` / ${fb.section_type}` : ""}
                        </span>
                        <StatusBadge status={fb.decision} />
                      </div>
                      <p className="mt-1.5 text-neutral-600">{fb.comments}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>

          {/* Right Panel (4 cols): Weekly Advisee Observation Logger */}
          <aside className="gabay-card flex flex-col p-5 lg:col-span-4">
            <div className="flex items-center gap-2">
              <NotebookPen className="h-4 w-4 text-gabay-cyan" />
              <h2 className="text-sm font-bold text-[#0A0A0A]">
                Weekly Advisee Observation Logger
              </h2>
            </div>
            <p className="mt-0.5 text-[11px] text-neutral-500">
              Logging for {selectedGroup.group_code}
            </p>

            <form onSubmit={handleLogObservation} className="mt-4 space-y-3">
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="text-[11px] font-semibold text-neutral-600">
                    Week #
                  </label>
                  <input
                    required
                    type="number"
                    min={1}
                    max={52}
                    value={obsWeek}
                    onChange={(e) => setObsWeek(Number(e.target.value))}
                    className="gabay-input mt-1 py-1.5 text-xs"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-neutral-600">
                    Attendance
                  </label>
                  <select
                    value={obsAttendance}
                    onChange={(e) =>
                      setObsAttendance(e.target.value as AttendanceStatus)
                    }
                    className="gabay-input mt-1 py-1.5 text-xs"
                  >
                    <option value="present">Present</option>
                    <option value="partial">Partial</option>
                    <option value="absent">Absent</option>
                  </select>
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-neutral-600">
                    Rating (1–5)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={5}
                    value={obsRating}
                    onChange={(e) => setObsRating(Number(e.target.value))}
                    className="gabay-input mt-1 py-1.5 text-xs"
                  />
                </div>
              </div>

              <textarea
                required
                rows={3}
                value={obsNotes}
                onChange={(e) => setObsNotes(e.target.value)}
                placeholder="Weekly consultation notes, blockers, and technical progress..."
                className="gabay-input text-xs"
              />
              <input
                value={obsActions}
                onChange={(e) => setObsActions(e.target.value)}
                placeholder="Expected action items for next week..."
                className="gabay-input py-2 text-xs"
              />
              <button type="submit" className="gabay-btn-cyan w-full text-xs">
                Log Weekly Observation
              </button>
            </form>

            {/* Logged Observations List */}
            <div className="mt-5 flex-1 space-y-2.5 border-t border-gabay-border pt-4">
              <p className="text-[11px] font-bold uppercase tracking-wider text-neutral-500">
                Recent Logs ({groupObservations.length})
              </p>
              {groupObservations.length === 0 ? (
                <p className="text-xs text-neutral-400">
                  No observations logged for this group yet.
                </p>
              ) : (
                groupObservations.map((obs) => (
                  <div
                    key={obs.id}
                    className="rounded-xl bg-gabay-canvas p-3 text-xs"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-[#0A0A0A]">
                        Week {obs.week_number} · {obs.progress_rating ?? 0}/5
                      </span>
                      <StatusBadge status={obs.attendance_status} />
                    </div>
                    <p className="mt-1.5 text-neutral-700">{obs.notes}</p>
                    {obs.action_items && (
                      <p className="mt-1 text-[11px] font-medium text-gabay-link">
                        Action: {obs.action_items}
                      </p>
                    )}
                  </div>
                ))
              )}
            </div>
          </aside>
        </div>
      </div>

      {/* Adviser Write Notes & Endorsement Popup Modal */}
      {reviewModalItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-lg rounded-panel border border-gabay-border bg-white p-6 shadow-card-md">
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-gabay-cyan">
                  {selectedGroup.group_code}
                </span>
                <h3 className="mt-0.5 text-base font-bold text-[#0A0A0A]">
                  {reviewModalItem.title}
                </h3>
                <p className="text-xs text-neutral-500">
                  {reviewModalItem.subtitle}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReviewModalItem(null)}
                className="rounded-lg p-1 text-neutral-400 hover:bg-gabay-card-muted hover:text-black"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form
              onSubmit={async (e) => {
                await handlePostFeedback(e);
                pushNotification({
                  title: `Adviser Note: ${reviewModalItem.title}`,
                  message: `${user?.full_name || "Adviser"} left a review note (${fbDecision.replace("_", " ")})`,
                  targetRoles: ["student"],
                  color: "#0EA5E9",
                });
                setReviewModalItem(null);
              }}
              className="mt-4 space-y-3"
            >
              <div className="grid gap-2.5 sm:grid-cols-3">
                <input
                  value={fbChapter}
                  onChange={(e) => setFbChapter(e.target.value)}
                  placeholder="Chapter (e.g. Chapter 1)"
                  className="gabay-input py-2 text-xs"
                />
                <input
                  value={fbSection}
                  onChange={(e) => setFbSection(e.target.value)}
                  placeholder="Section Type"
                  className="gabay-input py-2 text-xs"
                />
                <select
                  value={fbDecision}
                  onChange={(e) =>
                    setFbDecision(e.target.value as FeedbackDecision)
                  }
                  className="gabay-input py-2 text-xs"
                >
                  <option value="comment">Comment</option>
                  <option value="minor_revision">Minor Revision</option>
                  <option value="major_revision">Major Revision</option>
                  <option value="approved">Approved</option>
                </select>
              </div>

              <textarea
                required
                rows={3}
                value={fbComments}
                onChange={(e) => setFbComments(e.target.value)}
                placeholder="Write notes or feedback for the student group..."
                className="gabay-input text-xs"
              />

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-gabay-border pt-3">
                {selectedGroup.term_status === "endorsed_for_defense" ? (
                  <button
                    type="button"
                    onClick={() => void handleEndorseToggle()}
                    className="gabay-btn-light border-amber-300 bg-gabay-status-pending-bg text-xs text-gabay-status-pending"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Revoke Endorsement
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => void handleEndorseToggle()}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-gabay-status-verified px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
                  >
                    <ShieldCheck className="h-3.5 w-3.5" />
                    Endorse for Defense
                  </button>
                )}

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setReviewModalItem(null)}
                    className="gabay-btn-light text-xs"
                  >
                    Cancel
                  </button>
                  <button type="submit" className="gabay-btn-dark text-xs">
                    <MessageSquarePlus className="h-3.5 w-3.5" />
                    Post Notes
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </AppShell>
  );
}
