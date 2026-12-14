"use client";

import { AppShell } from "@/components/AppShell";
import { SharedScheduleCalendar } from "@/components/SharedScheduleCalendar";

export default function AdviserSchedulesPage() {
  return (
    <AppShell breadcrumb="Schedules" title="Schedules">
      <SharedScheduleCalendar viewerRole="adviser" />
    </AppShell>
  );
}
