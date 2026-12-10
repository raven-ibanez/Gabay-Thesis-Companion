"use client";

import { FormEvent, useEffect, useState } from "react";
import {
  Archive,
  ChevronRight,
  Plus,
  Search,
  UserPlus,
  Users,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { StatusBadge } from "@/components/StatusBadge";
import { useAuth } from "@/hooks/useAuth";
import { api } from "@/lib/api";
import {
  PREVIEW_ALL_USERS,
  PREVIEW_GROUPS_CATALOG,
} from "@/lib/preview-portal-data";
import type { GroupDetail, ProgramType, RoleName, UserProfile } from "@/lib/types";

export default function CoordinatorGroupsAndUsersPage() {
  const { isPreviewMode } = useAuth();

  const [tab, setTab] = useState<"groups" | "accounts" | "archive">("groups");
  const [groups, setGroups] = useState<GroupDetail[]>(PREVIEW_GROUPS_CATALOG);
  const [users, setUsers] = useState<UserProfile[]>(PREVIEW_ALL_USERS);
  const [search, setSearch] = useState("");
  const [selectedGroup, setSelectedGroup] = useState<GroupDetail | null>(
    PREVIEW_GROUPS_CATALOG[0]
  );
  const [notice, setNotice] = useState<string | null>(null);

  // Create Group Form
  const [showNewGroup, setShowNewGroup] = useState(false);
  const [groupCode, setGroupCode] = useState("");
  const [groupTitle, setGroupTitle] = useState("");
  const [groupProgram, setGroupProgram] = useState<ProgramType>("BSCS");
  const [academicYear, setAcademicYear] = useState("2026-2027");
  const [groupAdviserId, setGroupAdviserId] = useState("");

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
        if (gs.length > 0) {
          setGroups(gs);
          setSelectedGroup(gs[0]);
        }
        if (us.length > 0) setUsers(us);
      })
      .catch(() => {});
  }, [isPreviewMode]);

  const advisers = users.filter((u) => u.role === "adviser");
  const activeGroups = groups.filter((g) => g.term_status !== "archived");
  const archivedGroups = groups.filter((g) => g.term_status === "archived");

  const visibleGroups = (tab === "archive" ? archivedGroups : activeGroups).filter(
    (g) =>
      `${g.group_code} ${g.title} ${g.program} ${g.adviser_name ?? ""}`
        .toLowerCase()
        .includes(search.toLowerCase())
  );

  const visibleUsers = users.filter((u) =>
    `${u.full_name} ${u.email} ${u.role} ${u.institutional_id ?? ""}`
      .toLowerCase()
      .includes(search.toLowerCase())
  );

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
        title: groupTitle.trim(),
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
    setSelectedGroup(created);
    setGroupCode("");
    setGroupTitle("");
    setGroupAdviserId("");
    setShowNewGroup(false);
    setNotice(
      `Created ${created.group_code} on ${created.program} track (${created.current_term_label}).`
    );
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
    setSelectedGroup((curr) =>
      curr?.id === groupId
        ? {
            ...curr,
            adviser_id: adv?.id ?? null,
            adviser_name: adv?.full_name ?? null,
            adviser_email: adv?.email ?? null,
          }
        : curr
    );
    setNotice(
      `Updated assigned adviser to ${adv?.full_name ?? "Unassigned"}.`
    );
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

      {/* Search Bar & Primary Action Row (Matches Figma Groups Search Bar) */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div className="relative w-full max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-neutral-500" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={
              tab === "accounts" ? "Search users" : "Search groups"
            }
            className="w-full rounded-lg border border-gabay-border bg-gabay-card-muted py-2 pl-9 pr-3 text-xs font-medium text-[#0A0A0A] placeholder:text-neutral-500 focus:border-gabay-cyan focus:bg-white focus:outline-none"
          />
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
              onClick={() => setShowNewGroup((v) => !v)}
              className="gabay-btn-dark text-xs"
            >
              <Plus className="h-3.5 w-3.5" />
              Create Group
            </button>
          )
        )}
      </div>

      {/* Create Group Form */}
      {showNewGroup && tab === "groups" && (
        <form
          onSubmit={handleCreateGroup}
          className="gabay-card mb-6 grid gap-3 p-5 sm:grid-cols-12"
        >
          <div className="sm:col-span-3">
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
          <div className="sm:col-span-3">
            <label className="text-xs font-semibold text-neutral-700">
              Curriculum Track
            </label>
            <select
              value={groupProgram}
              onChange={(e) => setGroupProgram(e.target.value as ProgramType)}
              className="gabay-input mt-1 text-xs"
            >
              <option value="BSCS">BSCS (Methods of Research → Thesis 2)</option>
              <option value="BSIT">BSIT (Capstone 1 → Capstone 2)</option>
            </select>
          </div>
          <div className="sm:col-span-3">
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
          <div className="sm:col-span-3">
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
          <div className="sm:col-span-9">
            <label className="text-xs font-semibold text-neutral-700">
              Project Title
            </label>
            <input
              required
              value={groupTitle}
              onChange={(e) => setGroupTitle(e.target.value)}
              placeholder="Working research or capstone project title..."
              className="gabay-input mt-1 text-xs"
            />
          </div>
          <div className="flex items-end justify-end gap-2 sm:col-span-3">
            <button
              type="button"
              onClick={() => setShowNewGroup(false)}
              className="gabay-btn-light text-xs"
            >
              Cancel
            </button>
            <button type="submit" className="gabay-btn-cobalt text-xs">
              Create
            </button>
          </div>
        </form>
      )}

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
        /* EXACT FIGMA 3-COLUMN GROUP CARD GRID + FLOATING BLACK ">" PILL ACTION */
        <div className="space-y-6">
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {visibleGroups.map((g) => {
              const isSelected = selectedGroup?.id === g.id;
              return (
                <article
                  key={g.id}
                  onClick={() => setSelectedGroup(g)}
                  className={`relative flex cursor-pointer flex-col justify-between rounded-card border p-5 transition ${
                    isSelected
                      ? "border-black bg-white shadow-card-md ring-2 ring-gabay-cyan/25"
                      : "border-gabay-border bg-[#E5E7EB]/60 hover:bg-white"
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded-full bg-gabay-black px-2.5 py-0.5 text-[10px] font-bold text-white">
                        {g.program}
                      </span>
                      <StatusBadge status={g.term_status} />
                    </div>
                    <p className="mt-3 text-xs font-bold text-neutral-500">
                      {g.group_code} · AY {g.academic_year}
                    </p>
                    <h3 className="mt-1 line-clamp-2 text-sm font-bold text-[#0A0A0A]">
                      {g.title}
                    </h3>
                    <p className="mt-2 text-xs text-neutral-600">
                      Adviser: <strong>{g.adviser_name || "Unassigned"}</strong>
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

          {/* Selected Group Assignment & Track Inspector */}
          {selectedGroup && (
            <section className="gabay-card p-6">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-gabay-cyan">
                    Group Assignment Inspector
                  </span>
                  <h2 className="mt-1 text-base font-bold text-[#0A0A0A]">
                    {selectedGroup.group_code} — {selectedGroup.title}
                  </h2>
                  <p className="mt-0.5 text-xs text-neutral-500">
                    Track: {selectedGroup.program} · Term:{" "}
                    {selectedGroup.current_term_label} ·{" "}
                    {selectedGroup.members.length} student member(s)
                  </p>
                </div>

                {selectedGroup.term_status !== "archived" && (
                  <div className="flex items-center gap-2">
                    <label className="text-xs font-semibold text-neutral-600">
                      Assigned Adviser:
                    </label>
                    <select
                      value={selectedGroup.adviser_id ?? ""}
                      onChange={(e) =>
                        void handleReassignAdviser(
                          selectedGroup.id,
                          e.target.value
                        )
                      }
                      className="rounded-lg border border-gabay-border bg-gabay-card-muted px-3 py-1.5 text-xs font-semibold text-[#0A0A0A]"
                    >
                      <option value="">Unassigned</option>
                      {advisers.map((adv) => (
                        <option key={adv.id} value={adv.id}>
                          {adv.full_name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              <div className="mt-4 grid gap-3 sm:grid-cols-3">
                {selectedGroup.members.map((m) => (
                  <div
                    key={m.id}
                    className="rounded-xl bg-gabay-canvas p-3 text-xs border border-gabay-border"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-[#0A0A0A]">
                        {m.full_name}
                      </span>
                      {m.is_leader && (
                        <StatusBadge label="Leader" tone="active" />
                      )}
                    </div>
                    <p className="mt-0.5 text-neutral-500">{m.email}</p>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </AppShell>
  );
}
