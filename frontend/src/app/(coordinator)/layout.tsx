"use client";

import { RoleGuard } from "@/components/RoleGuard";

export default function CoordinatorRouteGroupLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <RoleGuard allowedRoles={["coordinator"]}>{children}</RoleGuard>;
}
