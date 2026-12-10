"use client";

import { RoleGuard } from "@/components/RoleGuard";

export default function AdviserRouteGroupLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <RoleGuard allowedRoles={["adviser"]}>{children}</RoleGuard>;
}
