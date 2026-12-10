"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Plus, X } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import type { RoleName } from "@/lib/types";

export interface NavSection {
  title?: string;
  items: { label: string; href: string }[];
}

const ROLE_NAV: Record<RoleName, NavSection[]> = {
  student: [
    {
      items: [
        { label: "Dashboard", href: "/student/dashboard" },
        { label: "My Tasks", href: "/student/my-tasks" },
        { label: "Schedules", href: "/student/schedules" },
      ],
    },
    {
      title: "DOCUMENTATION",
      items: [
        { label: "ACF Tracker", href: "/student/acf-tracker" },
        { label: "Manuscript Evaluator", href: "/student/manuscript-evaluator" },
        { label: "Gantt Chart", href: "/student/gantt-chart" },
      ],
    },
    {
      title: "WORKSPACE",
      items: [{ label: "Weekly Tasks", href: "/student/weekly-tasks" }],
    },
  ],
  adviser: [
    {
      items: [
        { label: "Dashboard", href: "/adviser/dashboard" },
        { label: "My Advisees", href: "/adviser/advisees" },
        { label: "ACF Verification", href: "/adviser/acf-verification" },
        { label: "Schedules", href: "/adviser/schedules" },
      ],
    },
  ],
  coordinator: [
    {
      items: [
        { label: "Dashboard", href: "/coordinator/dashboard" },
        { label: "Groups", href: "/coordinator/groups" },
        { label: "Research Standards", href: "/coordinator/research-standards" },
        { label: "Schedules", href: "/coordinator/schedules" },
      ],
    },
  ],
};

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  }
  return name.slice(0, 2).toUpperCase();
}

interface SidebarProps {
  mobileOpen?: boolean;
  onCloseMobile?: () => void;
}

export function Sidebar({ mobileOpen = false, onCloseMobile }: SidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, groups } = useAuth();

  if (!user) return null;

  const sections = ROLE_NAV[user.role];
  const primaryGroupCode = groups[0]?.group_code?.split("·")[0]?.trim() || "Group 1";
  const subtitle =
    user.role === "student"
      ? `Student · ${primaryGroupCode}`
      : user.role === "adviser"
      ? "Faculty Adviser"
      : "Program Coordinator";

  const quickActionHref =
    user.role === "student"
      ? "/student/weekly-tasks?new=1"
      : user.role === "adviser"
      ? "/adviser/dashboard"
      : "/coordinator/dashboard";

  const sidebarBody = (
    <div className="flex h-full w-[224px] flex-col bg-gabay-black px-4 py-6 text-white">
      {/* Brand Header */}
      <div className="flex items-center justify-between px-1.5">
        <Link
          href={sections[0].items[0].href}
          className="text-[20px] font-bold tracking-tight text-white"
        >
          Gabay
        </Link>
        {onCloseMobile && (
          <button
            type="button"
            onClick={onCloseMobile}
            className="rounded-lg p-1 text-neutral-400 hover:text-white md:hidden"
            aria-label="Close navigation"
          >
            <X className="h-5 w-5" />
          </button>
        )}
      </div>

      {/* Quick Action Button (+ Add Task — Direct from Figma) */}
      <button
        type="button"
        onClick={() => {
          onCloseMobile?.();
          router.push(quickActionHref);
        }}
        className="mt-5 flex w-full items-center justify-center gap-1.5 rounded-lg border border-gabay-sidebar-border bg-gabay-sidebar-btn px-3 py-2.5 text-xs font-semibold text-white transition hover:border-neutral-600 hover:bg-[#222226]"
      >
        <Plus className="h-3.5 w-3.5" />
        Add Task
      </button>

      {/* Navigation Sections */}
      <nav className="mt-6 flex-1 space-y-5 overflow-y-auto pr-0.5">
        {sections.map((section, sIdx) => (
          <div key={section.title ?? `sec-${sIdx}`}>
            {section.title && (
              <p className="mb-2 px-2.5 text-[10px] font-semibold uppercase tracking-wider text-gabay-sidebar-section">
                {section.title}
              </p>
            )}
            <ul className="space-y-1">
              {section.items.map((item) => {
                const isActive =
                  pathname === item.href ||
                  pathname.startsWith(`${item.href}/`);
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      onClick={onCloseMobile}
                      className={`block rounded-full px-3.5 py-2 text-[13px] transition ${
                        isActive
                          ? "bg-gabay-cyan font-semibold text-white shadow-sm"
                          : "font-normal text-gabay-sidebar-muted hover:bg-white/5 hover:text-white"
                      }`}
                    >
                      {item.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      {/* Bottom User Profile Block (Direct from Figma) */}
      <div className="mt-4 flex items-center gap-3 border-t border-white/10 pt-4 px-1">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gabay-avatar text-xs font-bold text-white">
          {getInitials(user.full_name)}
        </div>
        <div className="min-w-0">
          <p className="truncate text-[13px] font-medium text-white">
            {user.full_name}
          </p>
          <p className="truncate text-[11px] text-gabay-sidebar-section">
            {subtitle}
          </p>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Fixed Sidebar */}
      <aside className="hidden shrink-0 md:block">{sidebarBody}</aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div
            className="fixed inset-0 bg-black/50"
            onClick={onCloseMobile}
          />
          <div className="relative z-10 h-full">{sidebarBody}</div>
        </div>
      )}
    </>
  );
}
