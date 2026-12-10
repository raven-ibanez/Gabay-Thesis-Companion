"use client";

import { RoleGuard } from "@/components/RoleGuard";

export default function StudentRouteGroupLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <RoleGuard allowedRoles={["student"]}>{children}</RoleGuard>;
}
