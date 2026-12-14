"use client";

import { FormEvent, useEffect, useState } from "react";
import {
  Archive,
  ChevronRight,
  Pencil,
  Plus,
  Search,
  Trash2,
  UserMinus,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { StatusBadge } from "@/components/StatusBadge";
import { useAuth } from "@/hooks/useAuth";
import { api } from "@/lib/api";
import { usePortalStore } from "@/lib/portal-store";
import { PREVIEW_ALL_USERS } from "@/lib/preview-portal-data";
import {
  TERM_LABELS,
  type CurriculumTerm,
  type GroupDetail,
  type ProgramType,
  type RoleName,
  type UserProfile,
} from "@/lib/types";

const TERMS_BY_PROGRAM: Record<ProgramType, CurriculumTerm[]> = {
  BSCS: ["methods_of_research", "thesis_1", "thesis_2"],
  BSIT: ["capstone_1", "capstone_2"],
};

export default function CoordinatorGroupsAndUsersPage() {
  const { isPreviewMode } = useAuth();
  const { groupsCatalog: groups, setGroupsCatalog: setGroups } =
    usePortalStore();

  const [tab, setTab] = useState<"groups" | "accounts" | "archive">("groups");
  const [users, setUsers] = useState<UserProfile[]>(PREVIEW_ALL_USERS);
  const [search, setSearch] = useState("");
  const [sectionFilter, setSectionFilter] = useState<string>("ALL");
  const [notice, setNotice] = useState<string | null>(null);

  // Create Group Popup Modal
  const [showNewGroup, setShowNewGroup] = useState(false);
  const [groupCode, setGroupCode] = useState("");
  const [groupTitle, setGroupTitle] = useState("");
  const [groupProgram, setGroupProgram] = useState<ProgramType>("BSCS");
  const [groupSection, setGroupSection] = useState("BSCS-4A");
  const [academicYear, setAcademicYear] = useState("2026-2027");
  const [groupAdviserId, setGroupAdviserId] = useState("");

  // Edit Group Popup Modal (for adding/updating title, section & phase)
  const [editingGroup, setEditingGroup] = useState<GroupDetail | null>(null);
  const [editCode, setEditCode] = useState("");
  const [editTitle, setEditTitle] = useState("");
  const [editProgram, setEditProgram] = useState<ProgramType>("BSCS");
  const [editSection, setEditSection] = useState("");
  const [editTerm, setEditTerm] = useState<CurriculumTerm>("thesis_1");
  const [editAcademicYear, setEditAcademicYear] = useState("2026-2027");
  const [editAdviserId, setEditAdviserId] = useState("");

  // Manage Group Popup Modal (clickable cards -> manage members / kick / add)
  const [managedGroupId, setManagedGroupId] = useState<string | null>(null);
  const [addStudentId, setAddStudentId] = useState("");

  // Create User Form
  const [showNewUser, setShowNewUser] = useState(false);
  const [uName, setUName] = useState("");
  const [uEmail, setUEmail] = useState("");
  const [uPassword, setUPassword] = useState("");
  const [uRole, setURole] = useState<RoleName>("student");
  const [uProgram, setUProgram] = useState<ProgramType>("BSCS");
  const [uInstId, setUInstId] = useState("");

  useEffect(() => {
    if (isPreviewMode) return;
    Promise.all([api.listGroups(), api.listUsers()])
      .then(([gs, us]) => {
        if (gs.length > 0) setGroups(gs);
        if (us.length > 0) setUsers(us);
      })
      .catch(() => {});
  }, [isPreviewMode, setGroups]);

  const advisers = users.filter((u) => u.role === "adviser");
  const students = users.filter((u) => u.role === "student");
  const activeGroups = groups.filter((g) => g.term_status !== "archived");
  const archivedGroups = groups.filter((g) => g.term_status === "archived");

  const availableSections = Array.from(
    new Set(
      groups.map((g) => g.section || `${g.program}-4A`).filter(Boolean)
    )
  ).sort();

  const visibleGroups = (tab === "archive" ? archivedGroups : activeGroups).filter(
    (g) => {
      const sec = g.section || `${g.program}-4A`;
      if (sectionFilter !== "ALL" && sec !== sectionFilter) return false;
      return `${g.group_code} ${g.title} ${g.program} ${sec} ${g.adviser_name ?? ""}`
        .toLowerCase()
        .includes(search.toLowerCase());
    }
  );

  const visibleUsers = users.filter((u) =>
    `${u.full_name} ${u.email} ${u.role} ${u.institutional_id ?? ""}`
      .toLowerCase()
      .includes(search.toLowerCase())
  );

  const managedGroup =
    groups.find((g) => g.id === managedGroupId) ?? null;

  const availableStudentsForManaged = managedGroup
    ? students.filter(
        (s) =>
          !managedGroup.members.some(
            (m) => m.student_id === s.id || m.email === s.email
          )
      )
    : [];

  const handleCreateGroup = async (e: FormEvent) => {
    e.preventDefault();
    setNotice(null);
    const adv = advisers.find((a) => a.id === groupAdviserId);
    const initialTerm =
      groupProgram === "BSCS" ? "methods_of_research" : "capstone_1";
    const initialTermLabel =
      groupProgram === "BSCS" ? "Methods of Research" : "Capstone 1";

    let created: GroupDetail;
    if (!isPreviewMode) {
      created = await api.createGroup({
        group_code: groupCode.trim(),
        title: groupTitle.trim() || "Title Pending",
        program: groupProgram,
        academic_year: academicYear.trim(),
        adviser_id: groupAdviserId || null,
      });
    } else {
      created = {
        id: `grp-${Date.now()}`,
        group_code: groupCode.trim(),
        title: groupTitle.trim(),
        program: groupProgram,
        section: groupSection.trim() || `${groupProgram}-4A`,
        academic_year: academicYear.trim(),
        current_term: initialTerm,
        current_term_label: initialTermLabel,
        term_status: "in_progress",
        term_status_label: "In Progress",
        adviser_id: adv?.id ?? null,
        adviser_name: adv?.full_name ?? null,
        adviser_email: adv?.email ?? null,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        members: [],
      };
    }

    setGroups((prev) => [created, ...prev]);
    setGroupCode("");
    setGroupTitle("");
    setGroupSection(groupProgram === "BSCS" ? "BSCS-4A" : "BSIT-4A");
    setGroupAdviserId("");
    setShowNewGroup(false);
    setNotice(
      `Created ${created.group_code} on ${created.program} track (${created.current_term_label}).`
    );
  };

  const openEditModal = (g: GroupDetail) => {
    setEditingGroup(g);
    setEditCode(g.group_code);
    setEditTitle(g.title);
    setEditProgram(g.program);
    setEditSection(g.section || `${g.program}-4A`);
    setEditTerm(g.current_term);
    setEditAcademicYear(g.academic_year);
    setEditAdviserId(g.adviser_id ?? "");
  };

  const handleSaveEditGroup = (e: FormEvent) => {
    e.preventDefault();
    if (!editingGroup) return;
    const adv = advisers.find((a) => a.id === editAdviserId) ?? null;
    setGroups((prev) =>
      prev.map((g) =>
        g.id === editingGroup.id
          ? {
              ...g,
              group_code: editCode.trim() || g.group_code,
              title: editTitle.trim(),
              program: editProgram,
              section: editSection.trim() || `${editProgram}-4A`,
              current_term: editTerm,
              current_term_label: TERM_LABELS[editTerm],
              academic_year: editAcademicYear.trim() || g.academic_year,
              adviser_id: adv?.id ?? null,
              adviser_name: adv?.full_name ?? null,
              adviser_email: adv?.email ?? null,
              updated_at: new Date().toISOString(),
            }
          : g
      )
    );
    setNotice(
      `Updated ${editCode.trim() || editingGroup.group_code} (${TERM_LABELS[editTerm]}).`
    );
    setEditingGroup(null);
  };

  const handleReassignAdviser = async (groupId: string, newAdviserId: string) => {
    const adv = advisers.find((a) => a.id === newAdviserId) ?? null;
    if (!isPreviewMode) {
      await api.assignAdviser(groupId, adv?.id ?? null).catch(() => {});
    }
    setGroups((prev) =>
      prev.map((g) =>
        g.id === groupId
          ? {
              ...g,
              adviser_id: adv?.id ?? null,
              adviser_name: adv?.full_name ?? null,
              adviser_email: adv?.email ?? null,
            }
          : g
      )
    );
    setNotice(
      `Updated assigned adviser to ${adv?.full_name ?? "Unassigned"}.`
    );
  };

  const handleKickMember = (groupId: string, studentId: string, name: string) => {
    setGroups((prev) =>
      prev.map((g) =>
        g.id === groupId
          ? {
              ...g,
              members: g.members.filter((m) => m.student_id !== studentId),
            }
          : g
      )
    );
    setNotice(`Removed ${name} from the group.`);
  };

  const handleAddMemberToGroup = (groupId: string) => {
    if (!addStudentId) return;
    const student = students.find((s) => s.id === addStudentId);
    if (!student) return;
    setGroups((prev) =>
      prev.map((g) =>
        g.id === groupId
          ? {
              ...g,
              members: [
                ...g.members,
                {
                  id: `m-${Date.now()}`,
                  student_id: student.id,
                  full_name: student.full_name,
                  email: student.email,
                  institutional_id: student.institutional_id,
                  is_leader: g.members.length === 0,
                  joined_at: new Date().toISOString(),
                },
              ],
            }
          : g
      )
    );
    setAddStudentId("");
    setNotice(`Added ${student.full_name} to the group.`);
  };

  const handleDeleteGroup = (groupId: string, code: string) => {
    setGroups((prev) => prev.filter((g) => g.id !== groupId));
    setManagedGroupId(null);
    setNotice(`Removed group ${code}.`);
  };

  const handleCreateUser = async (e: FormEvent) => {
    e.preventDefault();
    setNotice(null);
    let created: UserProfile;
    if (!isPreviewMode) {
      created = await api.createUser({
        full_name: uName.trim(),
        email: uEmail.trim(),
        password: uPassword,
        role: uRole,
        program: uRole === "student" ? uProgram : null,
        institutional_id: uInstId.trim() || undefined,
      });
    } else {
      created = {
        id: `usr-${Date.now()}`,
        full_name: uName.trim(),
        email: uEmail.trim(),
        role: uRole,
        program: uRole === "student" ? uProgram : null,
        institutional_id: uInstId.trim() || null,
        is_active: true,
        created_at: new Date().toISOString(),
      };
    }

    setUsers((prev) => [created, ...prev]);
    setUName("");
    setUEmail("");
    setUPassword("");
    setUInstId("");
    setShowNewUser(false);
    setNotice(`Provisioned ${created.role} account for ${created.full_name}.`);
  };

  const handleToggleUserActive = async (target: UserProfile) => {
    const nextActive = !target.is_active;
    if (!isPreviewMode) {
      await api.updateUser(target.id, { is_active: nextActive }).catch(() => {});
    }
    setUsers((prev) =>
      prev.map((u) => (u.id === target.id ? { ...u, is_active: nextActive } : u))
    );
  };

  const rightSlot = (
    <div className="inline-flex rounded-full border border-gabay-border bg-gabay-card-muted p-1 text-xs">
      <button
        type="button"
        onClick={() => setTab("groups")}
        className={`rounded-full px-3.5 py-1.5 font-semibold transition ${
          tab === "groups"
            ? "bg-gabay-black text-white"
            : "text-neutral-600 hover:text-black"
        }`}
      >
        Groups ({activeGroups.length})
      </button>
      <button
        type="button"
        onClick={() => setTab("accounts")}
        className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 font-semibold transition ${
          tab === "accounts"
            ? "bg-gabay-black text-white"
            : "text-neutral-600 hover:text-black"
        }`}
      >
        <Users className="h-3.5 w-3.5" />
        Accounts ({users.length})
      </button>
      <button
        type="button"
        onClick={() => setTab("archive")}
        className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 font-semibold transition ${
          tab === "archive"
            ? "bg-gabay-black text-white"
            : "text-neutral-600 hover:text-black"
        }`}
      >
        <Archive className="h-3.5 w-3.5" />
        Archive ({archivedGroups.length})
      </button>
    </div>
  );

  return (
    <AppShell breadcrumb="Groups" title="Groups" rightSlot={rightSlot}>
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

      {/* Search Bar, Section Filter & Primary Action Row */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative w-64">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-neutral-500" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={
                tab === "accounts" ? "Search users" : "Search groups or section"
              }
              className="w-full rounded-lg border border-gabay-border bg-gabay-card-muted py-2 pl-9 pr-3 text-xs font-medium text-[#0A0A0A] placeholder:text-neutral-500 focus:border-gabay-cyan focus:bg-white focus:outline-none"
            />
          </div>

          {tab !== "accounts" && (
            <select
              value={sectionFilter}
              onChange={(e) => setSectionFilter(e.target.value)}
              aria-label="Filter by section"
              className="rounded-lg border border-gabay-border bg-white px-3 py-2 text-xs font-semibold text-neutral-700"
            >
              <option value="ALL">All Sections</option>
              {availableSections.map((sec) => (
                <option key={sec} value={sec}>
                  Section: {sec}
                </option>
              ))}
            </select>
          )}
        </div>

        {tab === "accounts" ? (
          <button
            type="button"
            onClick={() => setShowNewUser((v) => !v)}
            className="gabay-btn-dark text-xs"
          >
            <UserPlus className="h-3.5 w-3.5" />
            Provision Account
          </button>
        ) : (
          tab === "groups" && (
            <button
              type="button"
              onClick={() => setShowNewGroup(true)}
              className="gabay-btn-dark text-xs"
            >
              <Plus className="h-3.5 w-3.5" />
              Create Group
            </button>
          )
        )}
      </div>

      {/* Create Account Form */}
      {showNewUser && tab === "accounts" && (
        <form
          onSubmit={handleCreateUser}
          className="gabay-card mb-6 grid gap-3 p-5 sm:grid-cols-12"
        >
          <div className="sm:col-span-4">
            <label className="text-xs font-semibold text-neutral-700">
              Full Name
            </label>
            <input
              required
              value={uName}
              onChange={(e) => setUName(e.target.value)}
              placeholder="Juan Dela Cruz"
              className="gabay-input mt-1 text-xs"
            />
          </div>
          <div className="sm:col-span-4">
            <label className="text-xs font-semibold text-neutral-700">
              Institutional Email
            </label>
            <input
              required
              type="email"
              value={uEmail}
              onChange={(e) => setUEmail(e.target.value)}
              placeholder="user@gabay.edu.ph"
              className="gabay-input mt-1 text-xs"
            />
          </div>
          <div className="sm:col-span-4">
            <label className="text-xs font-semibold text-neutral-700">
              Temporary Password
            </label>
            <input
              required
              minLength={8}
              type="password"
              value={uPassword}
              onChange={(e) => setUPassword(e.target.value)}
              placeholder="Min. 8 characters"
              className="gabay-input mt-1 text-xs"
            />
          </div>
          <div className="sm:col-span-3">
            <label className="text-xs font-semibold text-neutral-700">Role</label>
            <select
              value={uRole}
              onChange={(e) => setURole(e.target.value as RoleName)}
              className="gabay-input mt-1 text-xs"
            >
              <option value="student">Student</option>
              <option value="adviser">Adviser</option>
              <option value="coordinator">Coordinator</option>
            </select>
          </div>
          <div className="sm:col-span-3">
            <label className="text-xs font-semibold text-neutral-700">
              Program Track
            </label>
            <select
              disabled={uRole !== "student"}
              value={uProgram}
              onChange={(e) => setUProgram(e.target.value as ProgramType)}
              className="gabay-input mt-1 text-xs disabled:opacity-50"
            >
              <option value="BSCS">BSCS</option>
              <option value="BSIT">BSIT</option>
            </select>
          </div>
          <div className="sm:col-span-3">
            <label className="text-xs font-semibold text-neutral-700">
              Student / Faculty ID
            </label>
            <input
              value={uInstId}
              onChange={(e) => setUInstId(e.target.value)}
              placeholder="2024-01920"
              className="gabay-input mt-1 text-xs"
            />
          </div>
          <div className="flex items-end justify-end gap-2 sm:col-span-3">
            <button
              type="button"
              onClick={() => setShowNewUser(false)}
              className="gabay-btn-light text-xs"
            >
              Cancel
            </button>
            <button type="submit" className="gabay-btn-cobalt text-xs">
              Save Account
            </button>
          </div>
        </form>
      )}

      {tab === "accounts" ? (
        /* User & Role Management Table */
        <section className="gabay-card overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-gabay-card-muted text-neutral-600">
                <th className="px-4 py-3 font-semibold">Name &amp; Email</th>
                <th className="px-4 py-3 font-semibold">Role</th>
                <th className="px-4 py-3 font-semibold">Track</th>
                <th className="px-4 py-3 font-semibold">ID</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 text-right font-semibold">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gabay-border">
              {visibleUsers.map((u) => (
                <tr key={u.id} className="hover:bg-gabay-canvas">
                  <td className="px-4 py-3">
                    <p className="font-bold text-[#0A0A0A]">{u.full_name}</p>
                    <p className="text-[11px] text-neutral-500">{u.email}</p>
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge
                      label={u.role}
                      tone={u.role === "coordinator" ? "dark" : "active"}
                      className="capitalize"
                    />
                  </td>
                  <td className="px-4 py-3 font-medium">
                    {u.program || "All Programs"}
                  </td>
                  <td className="px-4 py-3 text-neutral-600">
                    {u.institutional_id || "—"}
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge
                      label={u.is_active ? "Active" : "Inactive"}
                      tone={u.is_active ? "verified" : "returned"}
                    />
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => void handleToggleUserActive(u)}
                      className="font-semibold text-gabay-link hover:underline"
                    >
                      {u.is_active ? "Deactivate" : "Reactivate"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ) : (
        /* Clickable Group Cards with Edit Button (Project Title Optional) */
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {visibleGroups.map((g) => {
            const isSelected = managedGroupId === g.id;
            return (
              <article
                key={g.id}
                onClick={() => {
                  setManagedGroupId(g.id);
                  setAddStudentId("");
                }}
                className={`relative flex cursor-pointer flex-col justify-between rounded-card border p-5 transition ${
                  isSelected
                    ? "border-black bg-white shadow-card-md ring-2 ring-gabay-cyan/25"
                    : "border-gabay-border bg-[#E5E7EB]/60 hover:bg-white"
                }`}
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
                    <div className="flex items-center gap-1.5">
                      <StatusBadge status={g.term_status} />
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          openEditModal(g);
                        }}
                        title="Edit group title or phase"
                        className="inline-flex items-center gap-1 rounded-lg border border-gabay-border bg-white px-2 py-1 text-[11px] font-semibold text-neutral-700 hover:bg-gabay-card-muted"
                      >
                        <Pencil className="h-3 w-3" />
                        Edit
                      </button>
                    </div>
                  </div>
                  <p className="mt-3 text-xs font-bold text-neutral-500">
                    {g.group_code} · AY {g.academic_year}
                  </p>
                  <h3 className="mt-1 line-clamp-2 text-sm font-bold text-[#0A0A0A]">
                    {g.title ? (
                      g.title
                    ) : (
                      <span className="italic text-neutral-400">
                        Title Pending (Click Edit to add)
                      </span>
                    )}
                  </h3>
                  <p className="mt-2 text-xs text-neutral-600">
                    Adviser: <strong>{g.adviser_name || "Unassigned"}</strong>
                  </p>
                  <p className="mt-1 text-[11px] text-neutral-500">
                    {g.members.length} member(s) · Click card to manage
                  </p>
                </div>

                <div className="mt-5 flex items-center justify-between border-t border-gabay-border/80 pt-3">
                  <span className="text-xs font-semibold text-neutral-700">
                    {g.current_term_label}
                  </span>
                  <span className="inline-flex h-8 w-16 items-center justify-center rounded-full bg-gabay-black text-white shadow-pill">
                    <ChevronRight className="h-4 w-4" />
                  </span>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Create Group Popup Modal (Project Title Optional) */}
      {showNewGroup && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-lg rounded-panel border border-gabay-border bg-white p-6 shadow-card-md">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[#0A0A0A]">
                Create Research / Capstone Group
              </h3>
              <button
                type="button"
                onClick={() => setShowNewGroup(false)}
                className="rounded-lg p-1 text-neutral-400 hover:bg-gabay-card-muted hover:text-black"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleCreateGroup} className="mt-4 space-y-3.5">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="text-xs font-semibold text-neutral-700">
                    Group Code
                  </label>
                  <input
                    required
                    value={groupCode}
                    onChange={(e) => setGroupCode(e.target.value)}
                    placeholder="Group 6 · BSCS-2026-14"
                    className="gabay-input mt-1 text-xs"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-neutral-700">
                    Section
                  </label>
                  <input
                    required
                    value={groupSection}
                    onChange={(e) => setGroupSection(e.target.value)}
                    placeholder="e.g. BSCS-4A or BSIT-4B"
                    className="gabay-input mt-1 text-xs"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-neutral-700">
                    Academic Year
                  </label>
                  <input
                    required
                    value={academicYear}
                    onChange={(e) => setAcademicYear(e.target.value)}
                    className="gabay-input mt-1 text-xs"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="text-xs font-semibold text-neutral-700">
                    Curriculum Track
                  </label>
                  <select
                    value={groupProgram}
                    onChange={(e) => {
                      const next = e.target.value as ProgramType;
                      setGroupProgram(next);
                      setGroupSection(next === "BSCS" ? "BSCS-4A" : "BSIT-4A");
                    }}
                    className="gabay-input mt-1 text-xs"
                  >
                    <option value="BSCS">
                      BSCS (Methods of Research → Thesis 2)
                    </option>
                    <option value="BSIT">BSIT (Capstone 1 → Capstone 2)</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-semibold text-neutral-700">
                    Assign Adviser
                  </label>
                  <select
                    value={groupAdviserId}
                    onChange={(e) => setGroupAdviserId(e.target.value)}
                    className="gabay-input mt-1 text-xs"
                  >
                    <option value="">Unassigned</option>
                    {advisers.map((adv) => (
                      <option key={adv.id} value={adv.id}>
                        {adv.full_name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-neutral-700">
                  Project Title{" "}
                  <span className="font-normal text-neutral-400">
                    (Optional)
                  </span>
                </label>
                <input
                  value={groupTitle}
                  onChange={(e) => setGroupTitle(e.target.value)}
                  placeholder="Optional — leave blank if students don't have a title yet"
                  className="gabay-input mt-1 text-xs"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowNewGroup(false)}
                  className="gabay-btn-light text-xs"
                >
                  Cancel
                </button>
                <button type="submit" className="gabay-btn-cobalt text-xs">
                  Create Group
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Group Popup Modal (Add/Update Title when moving to next phase) */}
      {editingGroup && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-lg rounded-panel border border-gabay-border bg-white p-6 shadow-card-md">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[#0A0A0A]">
                Edit Group — {editingGroup.group_code}
              </h3>
              <button
                type="button"
                onClick={() => setEditingGroup(null)}
                className="rounded-lg p-1 text-neutral-400 hover:bg-gabay-card-muted hover:text-black"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveEditGroup} className="mt-4 space-y-3.5">
              <div>
                <label className="text-xs font-semibold text-neutral-700">
                  Project Title{" "}
                  <span className="font-normal text-neutral-400">
                    (Optional)
                  </span>
                </label>
                <input
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  placeholder="Enter research or capstone title..."
                  className="gabay-input mt-1 text-xs"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="text-xs font-semibold text-neutral-700">
                    Group Code
                  </label>
                  <input
                    required
                    value={editCode}
                    onChange={(e) => setEditCode(e.target.value)}
                    className="gabay-input mt-1 text-xs"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-neutral-700">
                    Section
                  </label>
                  <input
                    required
                    value={editSection}
                    onChange={(e) => setEditSection(e.target.value)}
                    placeholder="e.g. BSCS-4A"
                    className="gabay-input mt-1 text-xs"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="text-xs font-semibold text-neutral-700">
                    Academic Year
                  </label>
                  <input
                    required
                    value={editAcademicYear}
                    onChange={(e) => setEditAcademicYear(e.target.value)}
                    className="gabay-input mt-1 text-xs"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-neutral-700">
                    Curriculum Track
                  </label>
                  <select
                    value={editProgram}
                    onChange={(e) => {
                      const nextProg = e.target.value as ProgramType;
                      setEditProgram(nextProg);
                      setEditTerm(TERMS_BY_PROGRAM[nextProg][0]);
                    }}
                    className="gabay-input mt-1 text-xs"
                  >
                    <option value="BSCS">BSCS</option>
                    <option value="BSIT">BSIT</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-semibold text-neutral-700">
                    Current Phase / Term
                  </label>
                  <select
                    value={editTerm}
                    onChange={(e) =>
                      setEditTerm(e.target.value as CurriculumTerm)
                    }
                    className="gabay-input mt-1 text-xs"
                  >
                    {TERMS_BY_PROGRAM[editProgram].map((t) => (
                      <option key={t} value={t}>
                        {TERM_LABELS[t]}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-neutral-700">
                  Assigned Adviser
                </label>
                <select
                  value={editAdviserId}
                  onChange={(e) => setEditAdviserId(e.target.value)}
                  className="gabay-input mt-1 text-xs"
                >
                  <option value="">Unassigned</option>
                  {advisers.map((adv) => (
                    <option key={adv.id} value={adv.id}>
                      {adv.full_name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingGroup(null)}
                  className="gabay-btn-light text-xs"
                >
                  Cancel
                </button>
                <button type="submit" className="gabay-btn-cobalt text-xs">
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Manage Group Popup Modal (Members, Kick Member, Add Member, Adviser) */}
      {managedGroup && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-2xl rounded-panel border border-gabay-border bg-white p-6 shadow-card-md">
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-gabay-cyan">
                  Manage Group
                </span>
                <h3 className="mt-0.5 text-base font-bold text-[#0A0A0A]">
                  {managedGroup.group_code} —{" "}
                  {managedGroup.title || "Title Pending"}
                </h3>
                <p className="mt-0.5 text-xs text-neutral-500">
                  Track: {managedGroup.program} · Phase:{" "}
                  {managedGroup.current_term_label} · AY{" "}
                  {managedGroup.academic_year}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setManagedGroupId(null)}
                className="rounded-lg p-1 text-neutral-400 hover:bg-gabay-card-muted hover:text-black"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Adviser Assignment */}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-gabay-border bg-gabay-canvas p-3.5 text-xs">
              <label className="font-semibold text-neutral-700">
                Assigned Adviser
              </label>
              <select
                value={managedGroup.adviser_id ?? ""}
                onChange={(e) =>
                  void handleReassignAdviser(managedGroup.id, e.target.value)
                }
                className="rounded-lg border border-gabay-border bg-white px-3 py-1.5 text-xs font-semibold text-[#0A0A0A]"
              >
                <option value="">Unassigned</option>
                {advisers.map((adv) => (
                  <option key={adv.id} value={adv.id}>
                    {adv.full_name}
                  </option>
                ))}
              </select>
            </div>

            {/* Group Members List + Kick Button */}
            <div className="mt-4">
              <div className="mb-2 flex items-center justify-between">
                <h4 className="text-xs font-bold uppercase tracking-wider text-neutral-500">
                  Group Members ({managedGroup.members.length})
                </h4>
              </div>

              {managedGroup.members.length === 0 ? (
                <p className="rounded-xl border border-dashed border-gabay-border bg-gabay-canvas p-4 text-center text-xs text-neutral-500">
                  No members in this group yet.
                </p>
              ) : (
                <div className="grid gap-2.5 sm:grid-cols-2">
                  {managedGroup.members.map((m) => (
                    <div
                      key={m.id}
                      className="flex items-center justify-between gap-2 rounded-xl border border-gabay-border bg-gabay-canvas p-3 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="truncate font-bold text-[#0A0A0A]">
                            {m.full_name}
                          </span>
                          {m.is_leader && (
                            <StatusBadge label="Leader" tone="active" />
                          )}
                        </div>
                        <p className="truncate text-[11px] text-neutral-500">
                          {m.email}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          handleKickMember(
                            managedGroup.id,
                            m.student_id,
                            m.full_name
                          )
                        }
                        title={`Remove ${m.full_name} from group`}
                        className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-red-200 bg-gabay-status-returned-bg px-2.5 py-1 text-[11px] font-semibold text-gabay-status-returned hover:bg-red-100"
                      >
                        <UserMinus className="h-3 w-3" />
                        Kick
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {/* Add Student to Group */}
              {availableStudentsForManaged.length > 0 && (
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <select
                    value={addStudentId}
                    onChange={(e) => setAddStudentId(e.target.value)}
                    className="gabay-input flex-1 text-xs"
                  >
                    <option value="">Select student to add...</option>
                    {availableStudentsForManaged.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.full_name} ({s.program || "Student"})
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={!addStudentId}
                    onClick={() => handleAddMemberToGroup(managedGroup.id)}
                    className="gabay-btn-dark text-xs"
                  >
                    <UserPlus className="h-3.5 w-3.5" />
                    Add Member
                  </button>
                </div>
              )}
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-gabay-border pt-4">
              <button
                type="button"
                onClick={() =>
                  handleDeleteGroup(managedGroup.id, managedGroup.group_code)
                }
                className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-gabay-status-returned-bg px-3 py-2 text-xs font-semibold text-gabay-status-returned hover:bg-red-100"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete Group
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const target = managedGroup;
                    setManagedGroupId(null);
                    openEditModal(target);
                  }}
                  className="gabay-btn-light text-xs"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  Edit Title / Phase
                </button>
                <button
                  type="button"
                  onClick={() => setManagedGroupId(null)}
                  className="gabay-btn-dark text-xs"
                >
                  Done
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
