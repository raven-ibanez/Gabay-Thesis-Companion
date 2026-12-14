"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Lock, Mail } from "lucide-react";
import { getSupabaseBrowserClient } from "@/lib/supabase-browser";
import { getRoleHomePath, useAuth } from "@/hooks/useAuth";

export default function LoginPage() {
  const router = useRouter();
  const { user, error: authContextError, refreshProfile, signInPreview } =
    useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const visibleError = error || authContextError;

  useEffect(() => {
    if (user) {
      router.replace(getRoleHomePath(user.role));
    }
  }, [user, router]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const supabase = getSupabaseBrowserClient();
      const { error: authError } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (authError) throw authError;
      await refreshProfile();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Invalid email or password."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-gabay-canvas px-4 py-10">
      <div className="w-full max-w-sm rounded-2xl border border-gabay-border bg-white p-8 shadow-card-md">
        <div className="flex items-center justify-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-gabay-cyan" />
          <span className="text-2xl font-bold tracking-tight text-[#0A0A0A]">
            Gabay
          </span>
        </div>

        <p className="mt-2 text-center text-xs text-neutral-500">
          Sign in to your account
        </p>

        <form onSubmit={handleSubmit} className="mt-7 space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-neutral-700">
              Email
            </label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-neutral-400" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@gabay.edu.ph"
                className="gabay-input pl-10"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-neutral-700">
              Password
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-neutral-400" />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="gabay-input pl-10"
              />
            </div>
          </div>

          {visibleError && (
            <div className="rounded-lg border border-red-200 bg-gabay-status-returned-bg px-3.5 py-2.5 text-xs font-medium text-gabay-status-returned">
              {visibleError}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="gabay-btn-dark mt-2 w-full py-2.5"
          >
            {submitting ? "Signing in..." : "Sign In"}
          </button>
        </form>

        <div className="mt-6 border-t border-gabay-border pt-4">
          <p className="text-center text-[11px] font-medium text-neutral-400">
            Quick Access
          </p>
          <div className="mt-2.5 grid grid-cols-3 gap-2">
            {(["student", "adviser", "coordinator"] as const).map((role) => (
              <button
                key={role}
                type="button"
                onClick={() => {
                  signInPreview(role, "BSCS");
                  router.replace(getRoleHomePath(role));
                }}
                className="gabay-btn-light px-2 py-2 text-xs capitalize"
              >
                {role}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
