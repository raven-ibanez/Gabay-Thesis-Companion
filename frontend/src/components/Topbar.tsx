"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Bell,
  ChevronRight,
  Inbox,
  LayoutGrid,
  LogOut,
  Menu,
  UserCircle2,
} from "lucide-react";
import { getRoleHomePath, useAuth } from "@/hooks/useAuth";

interface TopbarProps {
  breadcrumb: string;
  title: string;
  rightSlot?: React.ReactNode;
  onOpenMobileNav?: () => void;
}

export function Topbar({
  breadcrumb,
  title,
  rightSlot,
  onOpenMobileNav,
}: TopbarProps) {
  const router = useRouter();
  const {
    user,
    isPreviewMode,
    previewProgram,
    setPreviewProgram,
    signInPreview,
    signOut,
  } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  const homeHref = user ? getRoleHomePath(user.role) : "/login";

  return (
    <header className="mb-6">
      {/* Top Breadcrumb + Floating Black Pill Toolbar Row (Direct from Figma) */}
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          {onOpenMobileNav && (
            <button
              type="button"
              onClick={onOpenMobileNav}
              className="rounded-lg border border-gabay-border bg-white p-1.5 text-neutral-700 hover:bg-neutral-50 md:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
          )}
          <nav
            aria-label="Breadcrumb"
            className="flex items-center gap-1.5 text-xs text-neutral-500"
          >
            <Link href={homeHref} className="hover:text-black">
              Gabay
            </Link>
            <ChevronRight className="h-3 w-3 text-neutral-400" />
            <span className="font-medium text-neutral-600">{breadcrumb}</span>
          </nav>
        </div>

        {/* Signature Floating Pure-Black Pill Toolbar */}
        <div className="relative flex items-center gap-3">
          <div className="flex items-center gap-4 rounded-full bg-gabay-black px-5 py-2.5 text-white shadow-pill">
            <Link
              href={homeHref}
              title="Dashboard Overview"
              className="text-white/90 transition hover:text-gabay-cyan"
            >
              <LayoutGrid className="h-4 w-4" />
            </Link>
            <Link
              href={
                user?.role === "student"
                  ? "/student/manuscript-evaluator"
                  : homeHref
              }
              title="Submissions & Feedback"
              className="text-white/90 transition hover:text-gabay-cyan"
            >
              <Inbox className="h-4 w-4" />
            </Link>
            <button
              type="button"
              onClick={() => {
                setNotifOpen((v) => !v);
                setMenuOpen(false);
              }}
              title="Notifications"
              className="relative text-white/90 transition hover:text-gabay-cyan"
            >
              <Bell className="h-4 w-4" />
              <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-gabay-cyan" />
            </button>
            <button
              type="button"
              onClick={() => {
                setMenuOpen((v) => !v);
                setNotifOpen(false);
              }}
              title="Account & Session"
              className="text-white/90 transition hover:text-gabay-cyan"
            >
              <UserCircle2 className="h-4 w-4" />
            </button>
          </div>

          {/* Notifications Popover */}
          {notifOpen && (
            <div className="absolute right-0 top-12 z-40 w-80 rounded-card border border-gabay-border bg-white p-4 shadow-card-md">
              <p className="text-xs font-bold uppercase tracking-wider text-neutral-500">
                Recent Updates
              </p>
              <ul className="mt-3 space-y-2.5 text-xs">
                <li className="rounded-lg bg-gabay-canvas p-2.5">
                  <p className="font-semibold text-neutral-900">
                    Dr. Elena Santos left feedback on Draft v3
                  </p>
                  <p className="mt-0.5 text-neutral-500">
                    Chapter 1 — Statement of the Problem · Minor revision requested
                  </p>
                </li>
                <li className="rounded-lg bg-gabay-canvas p-2.5">
                  <p className="font-semibold text-neutral-900">
                    ACF #3 marked Returned
                  </p>
                  <p className="mt-0.5 text-neutral-500">
                    Please re-upload full-page scan with visible signature.
                  </p>
                </li>
              </ul>
            </div>
          )}

          {/* Profile / Preview Switcher Popover */}
          {menuOpen && user && (
            <div className="absolute right-0 top-12 z-40 w-64 rounded-card border border-gabay-border bg-white p-4 shadow-card-md">
              <p className="text-sm font-bold text-neutral-900">
                {user.full_name}
              </p>
              <p className="text-xs text-neutral-500">{user.email}</p>

              {isPreviewMode && (
                <div className="mt-3 border-t border-gabay-border pt-3 space-y-3">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
                      Preview Role
                    </p>
                    <div className="mt-1.5 grid grid-cols-3 gap-1">
                      {(["student", "adviser", "coordinator"] as const).map(
                        (r) => (
                          <button
                            key={r}
                            type="button"
                            onClick={() => {
                              signInPreview(r, previewProgram);
                              setMenuOpen(false);
                              router.replace(getRoleHomePath(r));
                            }}
                            className={`rounded-lg px-2 py-1.5 text-[11px] font-semibold capitalize transition ${
                              user.role === r
                                ? "bg-gabay-black text-white"
                                : "bg-gabay-card-muted text-neutral-700 hover:bg-neutral-200"
                            }`}
                          >
                            {r}
                          </button>
                        )
                      )}
                    </div>
                  </div>

                  {user.role === "student" && (
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
                        Preview Curriculum Track
                      </p>
                      <div className="mt-1.5 grid grid-cols-2 gap-1.5">
                        {(["BSCS", "BSIT"] as const).map((prog) => (
                          <button
                            key={prog}
                            type="button"
                            onClick={() => setPreviewProgram(prog)}
                            className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                              previewProgram === prog
                                ? "bg-gabay-cyan text-white"
                                : "bg-gabay-card-muted text-neutral-700 hover:bg-neutral-200"
                            }`}
                          >
                            {prog} ({prog === "BSCS" ? "3-Term" : "2-Term"})
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              <button
                type="button"
                onClick={async () => {
                  setMenuOpen(false);
                  await signOut();
                  router.replace("/login");
                }}
                className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg border border-gabay-border bg-gabay-card-muted px-3 py-2 text-xs font-semibold text-neutral-800 hover:bg-neutral-200"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign Out
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Page Heading Row */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-[26px] font-bold tracking-tight text-[#0A0A0A]">
          {title}
        </h1>
        {rightSlot}
      </div>
    </header>
  );
}
