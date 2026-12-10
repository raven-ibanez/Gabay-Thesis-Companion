"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { getRoleHomePath, useAuth } from "@/hooks/useAuth";
import type { RoleName } from "@/lib/types";

interface RoleGuardProps {
  allowedRoles: RoleName[];
  children: React.ReactNode;
}

export function RoleGuard({ allowedRoles, children }: RoleGuardProps) {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;
    if (!user) {
      router.replace("/login");
      return;
    }
    if (!allowedRoles.includes(user.role)) {
      router.replace(getRoleHomePath(user.role));
    }
  }, [loading, user, allowedRoles, router]);

  if (loading || !user || !allowedRoles.includes(user.role)) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-white">
        <div className="flex flex-col items-center gap-3">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-gabay-border border-t-gabay-cyan" />
          <p className="text-xs font-medium text-neutral-500">
            Loading Gabay workspace...
          </p>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
