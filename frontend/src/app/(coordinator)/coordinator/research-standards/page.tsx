"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { StatusBadge } from "@/components/StatusBadge";
import { useAuth } from "@/hooks/useAuth";
import { api } from "@/lib/api";
import { PREVIEW_RESEARCH_STANDARDS } from "@/lib/preview-portal-data";
import type { ResearchStandard } from "@/lib/types";

const DEFAULT_CHAPTERS = [
  "Chapter 1",
  "Chapter 2",
  "Chapter 3",
  "Chapter 4",
  "Chapter 5",
];

export default function CoordinatorResearchStandardsPage() {
  const { isPreviewMode } = useAuth();

  const [standards, setStandards] = useState<ResearchStandard[]>(
    PREVIEW_RESEARCH_STANDARDS
  );
  const [selectedChapter, setSelectedChapter] = useState<string>("Chapter 1");
  const [selectedStandardId, setSelectedStandardId] = useState<string | null>(
    PREVIEW_RESEARCH_STANDARDS[0]?.id ?? null
  );
  const [programFilter, setProgramFilter] = useState<"ALL" | "BSCS" | "BSIT">(
    "ALL"
  );
  const [isCreatingNew, setIsCreatingNew] = useState(false);

  // Right-column "Edit Criterion" form fields (Direct from Figma Research Standards)
  const [formProgram, setFormProgram] = useState<"ALL" | "BSCS" | "BSIT">(
    "ALL"
  );
  const [formChapter, setFormChapter] = useState("Chapter 1");
  const [formSectionType, setFormSectionType] = useState(
    "Background of the Study"
  );
  const [formCriterion, setFormCriterion] = useState(
    "Contextual Problem Grounding"
  );
  const [formDescription, setFormDescription] = useState(
    PREVIEW_RESEARCH_STANDARDS[0]?.description ?? ""
  );
  const [formWeight, setFormWeight] = useState(1.5);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (isPreviewMode) return;
    api
      .listStandards({ include_inactive: true })
      .then((rows) => {
        if (rows.length > 0) {
          setStandards(rows);
          setSelectedChapter(rows[0].chapter);
          loadIntoEditor(rows[0]);
        }
      })
      .catch(() => {});
  }, [isPreviewMode]);

  const loadIntoEditor = (std: ResearchStandard) => {
    setIsCreatingNew(false);
    setSelectedStandardId(std.id);
    setFormProgram(std.program);
    setFormChapter(std.chapter);
    setFormSectionType(std.section_type);
    setFormCriterion(std.criterion);
    setFormDescription(std.description);
    setFormWeight(std.rubric_weight);
  };

  const startNewCriterion = () => {
    setIsCreatingNew(true);
    setSelectedStandardId(null);
    setFormProgram(programFilter);
    setFormChapter(selectedChapter);
    setFormSectionType("");
    setFormCriterion("");
    setFormDescription("");
    setFormWeight(1.5);
  };

  const chapters = useMemo(() => {
    const set = new Set<string>(DEFAULT_CHAPTERS);
    standards.forEach((s) => set.add(s.chapter));
    return Array.from(set);
  }, [standards]);

  const chapterCriteria = useMemo(() => {
    return standards.filter((s) => {
      const matchChapter = s.chapter === selectedChapter;
      const matchProg =
        programFilter === "ALL" ||
        s.program === programFilter ||
        s.program === "ALL";
      return matchChapter && matchProg;
    });
  }, [standards, selectedChapter, programFilter]);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!formSectionType.trim() || !formCriterion.trim()) return;
    setNotice(null);

    if (isCreatingNew || !selectedStandardId) {
      let created: ResearchStandard;
      if (!isPreviewMode) {
        created = await api.createStandard({
          program: formProgram,
          chapter: formChapter.trim(),
          section_type: formSectionType.trim(),
          criterion: formCriterion.trim(),
          description: formDescription.trim() || formCriterion.trim(),
          rubric_weight: formWeight,
          is_mandatory: true,
          sort_order: chapterCriteria.length + 1,
        });
      } else {
        created = {
          id: `rs-${Date.now()}`,
          program: formProgram,
          term: null,
          chapter: formChapter.trim(),
          section_type: formSectionType.trim(),
          criterion: formCriterion.trim(),
          description: formDescription.trim() || formCriterion.trim(),
          rubric_weight: formWeight,
          is_mandatory: true,
          sort_order: chapterCriteria.length + 1,
          is_active: true,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        };
      }
      setStandards((prev) => [...prev, created]);
      setSelectedChapter(created.chapter);
      loadIntoEditor(created);
      setNotice(`Added "${created.criterion}" to ${created.chapter}.`);
    } else {
      if (!isPreviewMode) {
        await api
          .updateStandard(selectedStandardId, {
            program: formProgram,
            chapter: formChapter.trim(),
            section_type: formSectionType.trim(),
            criterion: formCriterion.trim(),
            description: formDescription.trim(),
            rubric_weight: formWeight,
          })
          .catch(() => {});
      }
      setStandards((prev) =>
        prev.map((s) =>
          s.id === selectedStandardId
            ? {
                ...s,
                program: formProgram,
                chapter: formChapter.trim(),
                section_type: formSectionType.trim(),
                criterion: formCriterion.trim(),
                description: formDescription.trim(),
                rubric_weight: formWeight,
              }
            : s
        )
      );
      setNotice(`Saved changes to "${formCriterion.trim()}".`);
    }
  };

  const handleDelete = async () => {
    if (!selectedStandardId) return;
    if (!isPreviewMode) {
      await api.deleteStandard(selectedStandardId).catch(() => {});
    }
    const remaining = standards.filter((s) => s.id !== selectedStandardId);
    setStandards(remaining);
    setNotice("Criterion removed from research_standards.");
    const next = remaining.find((s) => s.chapter === selectedChapter) ?? remaining[0];
    if (next) loadIntoEditor(next);
    else startNewCriterion();
  };

  const rightSlot = (
    <div className="flex flex-wrap items-center gap-2">
      <div className="inline-flex rounded-full border border-gabay-border bg-gabay-card-muted p-0.5 text-xs">
        {(["ALL", "BSCS", "BSIT"] as const).map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => setProgramFilter(p)}
            className={`rounded-full px-3 py-1 font-semibold transition ${
              programFilter === p
                ? "bg-gabay-black text-white"
                : "text-neutral-600 hover:text-black"
            }`}
          >
            {p}
          </button>
        ))}
      </div>
      <button
        type="button"
        onClick={startNewCriterion}
        className="gabay-btn-cyan text-xs"
      >
        <Plus className="h-3.5 w-3.5" />
        New Criterion
      </button>
    </div>
  );

  return (
    <AppShell
      breadcrumb="Research Standards"
      title="Research Standards"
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

      {/* EXACT FIGMA 3-COLUMN LAYOUT: Chapters | Section Criteria | Edit Criterion */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* Column 1: Chapters Card (4 cols) */}
        <section className="gabay-card p-5 lg:col-span-3">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#0A0A0A]">Chapters</h2>
            <span className="text-xs font-semibold text-neutral-500">
              {chapters.length} chapters
            </span>
          </div>

          <div className="space-y-2.5">
            {chapters.map((ch) => {
              const count = standards.filter((s) => s.chapter === ch).length;
              const active = selectedChapter === ch;
              return (
                <button
                  key={ch}
                  type="button"
                  onClick={() => {
                    setSelectedChapter(ch);
                    const first = standards.find((s) => s.chapter === ch);
                    if (first) loadIntoEditor(first);
                  }}
                  className={`flex w-full items-center justify-between rounded-lg border px-4 py-3 text-left text-xs font-semibold transition ${
                    active
                      ? "border-gabay-cyan bg-[#F0FBFF] text-[#0A0A0A] shadow-card"
                      : "border-gabay-border bg-gabay-card-muted text-neutral-700 hover:bg-neutral-200/70"
                  }`}
                >
                  <span>{ch}</span>
                  <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-bold text-neutral-600 border border-gabay-border">
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Column 2: Criteria List for Selected Chapter (4 cols) */}
        <section className="gabay-card p-5 lg:col-span-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#0A0A0A]">
              {selectedChapter} Guidelines
            </h2>
            <span className="text-xs font-semibold text-neutral-500">
              {chapterCriteria.length} criteria
            </span>
          </div>

          <div className="space-y-3">
            {chapterCriteria.length === 0 ? (
              <div className="rounded-xl border border-dashed border-gabay-border bg-gabay-canvas p-6 text-center text-xs text-neutral-500">
                No guidelines for {selectedChapter} under {programFilter}. Click{" "}
                <strong>New Criterion</strong> to add one.
              </div>
            ) : (
              chapterCriteria.map((std) => {
                const isSelected =
                  !isCreatingNew && selectedStandardId === std.id;
                return (
                  <button
                    key={std.id}
                    type="button"
                    onClick={() => loadIntoEditor(std)}
                    className={`w-full rounded-xl border p-4 text-left transition ${
                      isSelected
                        ? "border-black bg-white shadow-card-md"
                        : "border-gabay-border bg-gabay-card-muted/70 hover:bg-white"
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] font-bold uppercase tracking-wide text-gabay-link">
                        {std.section_type}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <StatusBadge
                          label={std.program}
                          tone={std.program === "ALL" ? "neutral" : "dark"}
                        />
                        <span className="text-[10px] font-semibold text-neutral-500">
                          wt {std.rubric_weight}
                        </span>
                      </div>
                    </div>
                    <p className="mt-1.5 text-xs font-bold text-[#0A0A0A]">
                      {std.criterion}
                    </p>
                    <p className="mt-1 line-clamp-2 text-[11px] text-neutral-600">
                      {std.description}
                    </p>
                  </button>
                );
              })
            )}
          </div>
        </section>

        {/* Column 3: Edit Criterion Form (4 cols — Exact Figma Field Structure) */}
        <section className="gabay-card p-5 lg:col-span-4">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#0A0A0A]">
              {isCreatingNew ? "Add Criterion" : "Edit Criterion"}
            </h2>
            {!isCreatingNew && selectedStandardId && (
              <button
                type="button"
                onClick={() => void handleDelete()}
                className="inline-flex items-center gap-1 text-xs font-semibold text-gabay-status-returned hover:underline"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete
              </button>
            )}
          </div>

          <form onSubmit={handleSave} className="space-y-3.5">
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="text-xs font-medium text-neutral-700">
                  Program:
                </label>
                <select
                  value={formProgram}
                  onChange={(e) =>
                    setFormProgram(e.target.value as "ALL" | "BSCS" | "BSIT")
                  }
                  className="gabay-input mt-1 py-2 text-xs"
                >
                  <option value="ALL">ALL</option>
                  <option value="BSCS">BSCS</option>
                  <option value="BSIT">BSIT</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-medium text-neutral-700">
                  Chapter:
                </label>
                <input
                  required
                  value={formChapter}
                  onChange={(e) => setFormChapter(e.target.value)}
                  className="gabay-input mt-1 py-2 text-xs"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-medium text-neutral-700">
                Section type:
              </label>
              <input
                required
                value={formSectionType}
                onChange={(e) => setFormSectionType(e.target.value)}
                placeholder="e.g. Statement of the Problem"
                className="gabay-input mt-1 py-2 text-xs"
              />
            </div>

            <div>
              <label className="text-xs font-medium text-neutral-700">
                Criterion:
              </label>
              <input
                required
                value={formCriterion}
                onChange={(e) => setFormCriterion(e.target.value)}
                placeholder="e.g. Specific & Measurable Sub-Problems"
                className="gabay-input mt-1 py-2 text-xs"
              />
            </div>

            <div>
              <label className="text-xs font-medium text-neutral-700">
                Writing Guideline / Rubric Description:
              </label>
              <textarea
                required
                rows={5}
                value={formDescription}
                onChange={(e) => setFormDescription(e.target.value)}
                placeholder="Detailed deterministic standard evaluated during manuscript review..."
                className="gabay-input mt-1 text-xs"
              />
            </div>

            <div>
              <label className="text-xs font-medium text-neutral-700">
                Rubric Weight:
              </label>
              <input
                type="number"
                step="0.25"
                min={0}
                max={10}
                value={formWeight}
                onChange={(e) => setFormWeight(Number(e.target.value))}
                className="gabay-input mt-1 py-2 text-xs"
              />
            </div>

            {/* Action Buttons matching Figma bottom pair */}
            <div className="flex items-center gap-2.5 pt-2">
              <button type="submit" className="gabay-btn-dark flex-1 text-xs">
                {isCreatingNew ? "Add Criterion" : "Save Changes"}
              </button>
              <button
                type="button"
                onClick={() => {
                  const orig = standards.find(
                    (s) => s.id === selectedStandardId
                  );
                  if (orig) loadIntoEditor(orig);
                }}
                className="gabay-btn-light text-xs"
              >
                Reset
              </button>
            </div>
          </form>
        </section>
      </div>
    </AppShell>
  );
}
