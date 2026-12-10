"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import { api } from "@/lib/api";
import { getSupabaseBrowserClient } from "@/lib/supabase-browser";
import { getPreviewGroup, PREVIEW_USERS } from "@/lib/preview-data";
import type { GroupSummary, ProgramType, RoleName, UserProfile } from "@/lib/types";

const PREVIEW_STORAGE_KEY = "gabay_preview_session_v1";

interface PreviewSession {
  role: RoleName;
  program: ProgramType;
}

interface AuthContextValue {
  user: UserProfile | null;
  groups: GroupSummary[];
  loading: boolean;
  error: string | null;
  isPreviewMode: boolean;
  previewProgram: ProgramType;
  setPreviewProgram: (program: ProgramType) => void;
  signInPreview: (role: RoleName, program?: ProgramType) => void;
  refreshProfile: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function getRoleHomePath(role: RoleName): string {
  switch (role) {
    case "student":
      return "/student/dashboard";
    case "adviser":
      return "/adviser/dashboard";
    case "coordinator":
      return "/coordinator/dashboard";
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [groups, setGroups] = useState<GroupSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isPreviewMode, setIsPreviewMode] = useState(false);
  const [previewProgram, setPreviewProgramState] = useState<ProgramType>("BSCS");

  const applyPreviewSession = (role: RoleName, program: ProgramType) => {
    const baseUser = PREVIEW_USERS[role];
    const resolvedUser: UserProfile =
      role === "student" ? { ...baseUser, program } : baseUser;
    const previewGroup = getPreviewGroup(program);
    setUser(resolvedUser);
    setGroups([
      {
        id: previewGroup.id,
        group_code: previewGroup.group_code,
        title: previewGroup.title,
        program: previewGroup.program,
        academic_year: previewGroup.academic_year,
        current_term: previewGroup.current_term,
        current_term_label: previewGroup.current_term_label,
        term_status: previewGroup.term_status,
        term_status_label: previewGroup.term_status_label,
      },
    ]);
    setIsPreviewMode(true);
    setPreviewProgramState(program);
    setError(null);
    setLoading(false);
  };

  const signInPreview = (role: RoleName, program: ProgramType = "BSCS") => {
    if (typeof window !== "undefined") {
      window.localStorage.setItem(
        PREVIEW_STORAGE_KEY,
        JSON.stringify({ role, program } satisfies PreviewSession)
      );
    }
    applyPreviewSession(role, program);
  };

  const setPreviewProgram = (program: ProgramType) => {
    setPreviewProgramState(program);
    if (isPreviewMode && user) {
      signInPreview(user.role, program);
    }
  };

  const refreshProfile = async () => {
    setLoading(true);
    setError(null);

    // 1. Check active local preview session first
    if (typeof window !== "undefined") {
      const raw = window.localStorage.getItem(PREVIEW_STORAGE_KEY);
      if (raw) {
        try {
          const parsed = JSON.parse(raw) as PreviewSession;
          applyPreviewSession(parsed.role, parsed.program || "BSCS");
          return;
        } catch {
          window.localStorage.removeItem(PREVIEW_STORAGE_KEY);
        }
      }
    }

    // 2. Otherwise check Supabase Auth + FastAPI /api/auth/me
    try {
      const supabase = getSupabaseBrowserClient();
      const { data } = await supabase.auth.getSession();
      if (!data.session) {
        setUser(null);
        setGroups([]);
        setIsPreviewMode(false);
        return;
      }
      const me = await api.getMe();
      setUser(me.user);
      setGroups(me.groups);
      setIsPreviewMode(false);
    } catch (err) {
      setUser(null);
      setGroups([]);
      setIsPreviewMode(false);
      // Do not surface missing-env errors on the login page
      const msg = err instanceof Error ? err.message : "Authentication failed";
      if (!msg.includes("Missing NEXT_PUBLIC_SUPABASE_URL")) {
        setError(msg);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void refreshProfile();
    try {
      const supabase = getSupabaseBrowserClient();
      const { data: sub } = supabase.auth.onAuthStateChange(() => {
        if (
          typeof window !== "undefined" &&
          window.localStorage.getItem(PREVIEW_STORAGE_KEY)
        ) {
          return;
        }
        void refreshProfile();
      });
      return () => sub.subscription.unsubscribe();
    } catch {
      setLoading(false);
    }
  }, []);

  const signOut = async () => {
    if (typeof window !== "undefined") {
      window.localStorage.removeItem(PREVIEW_STORAGE_KEY);
    }
    try {
      const supabase = getSupabaseBrowserClient();
      await supabase.auth.signOut();
    } catch {
      // Ignore if Supabase env is not configured in preview mode
    }
    setUser(null);
    setGroups([]);
    setIsPreviewMode(false);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        groups,
        loading,
        error,
        isPreviewMode,
        previewProgram,
        setPreviewProgram,
        signInPreview,
        refreshProfile,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
