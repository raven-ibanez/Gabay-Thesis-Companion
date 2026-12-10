"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { getRoleHomePath, useAuth } from "@/hooks/useAuth";

export default function RootRedirectPage() {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;
    if (!user) {
      router.replace("/login");
    } else {
      router.replace(getRoleHomePath(user.role));
    }
  }, [loading, user, router]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-white">
      <div className="h-8 w-8 animate-spin rounded-full border-2 border-gabay-border border-t-gabay-cyan" />
    </div>
  );
}
