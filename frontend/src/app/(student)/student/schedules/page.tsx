"use client";

import { AppShell } from "@/components/AppShell";
import { SharedScheduleCalendar } from "@/components/SharedScheduleCalendar";

export default function StudentSchedulesPage() {
  return (
    <AppShell breadcrumb="Schedules" title="Schedules">
      <SharedScheduleCalendar viewerRole="student" />
    </AppShell>
  );
}
