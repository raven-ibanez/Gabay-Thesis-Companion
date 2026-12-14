"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import { PREVIEW_TASKS, PREVIEW_USERS } from "@/lib/preview-data";
import { PREVIEW_GROUPS_CATALOG } from "@/lib/preview-portal-data";
import type {
  CustomWeek,
  GroupDetail,
  InboxMessage,
  PortalNotification,
  RoleName,
  ScheduleAudience,
  ScheduleEventItem,
  UserProfile,
  WeeklyTask,
} from "@/lib/types";

const SCHEDULES_STORAGE_KEY = "gabay_shared_schedules_v1";
const NOTIFS_STORAGE_KEY = "gabay_shared_notifications_v1";
const GROUPS_STORAGE_KEY = "gabay_shared_groups_v2";
const INBOX_STORAGE_KEY = "gabay_shared_inbox_v1";
const TASKS_STORAGE_KEY = "gabay_shared_tasks_v1";
const WEEKS_STORAGE_KEY = "gabay_custom_weeks_v1";

export const SCHEDULE_PRIORITY_COLORS = [
  { label: "Urgent / Defense", hex: "#E11D48" },
  { label: "Deadline / Cutoff", hex: "#F59E0B" },
  { label: "Weekly Consultation", hex: "#0EA5E9" },
  { label: "Milestone / Review", hex: "#10B981" },
  { label: "Coordinator Notice", hex: "#7C3AED" },
  { label: "General", hex: "#334155" },
] as const;

const INITIAL_WEEKS: CustomWeek[] = [
  { weekNumber: 4, label: "Week 4 · Oct 12 – Oct 18" },
  { weekNumber: 5, label: "Week 5 · Oct 19 – Oct 25" },
  { weekNumber: 6, label: "Week 6 · Oct 26 – Nov 1" },
  { weekNumber: 7, label: "Week 7 · Nov 2 – Nov 8" },
  { weekNumber: 8, label: "Week 8 · Nov 9 – Nov 15" },
];

const INITIAL_SCHEDULES: ScheduleEventItem[] = [
  {
    id: "sch-1",
    title: "Weekly Consultation #3 — RRL Synthesis",
    description:
      "Review thematic literature matrix, citation currency, and Chapter 2 synthesis gaps.",
    date: "2026-10-14",
    time: "2:00 PM – 3:00 PM",
    location: "CCS Faculty Room 302",
    color: "#0EA5E9",
    priorityLabel: "Weekly Consultation",
    audience: "both",
    calendarScope: "BSCS",
    groupLabel: "Group 1 · BSCS",
    createdByRole: "coordinator",
    createdAt: "2026-10-01T08:00:00Z",
  },
  {
    id: "sch-2",
    title: "Adviser Endorsement Cutoff (Midterm Defense)",
    description:
      "Final deadline for advisers to endorse Thesis 1 and Capstone 1 groups for proposal defense.",
    date: "2026-10-18",
    time: "5:00 PM",
    location: "Gabay FSM Portal",
    color: "#F59E0B",
    priorityLabel: "Deadline / Cutoff",
    audience: "both",
    calendarScope: "ALL",
    groupLabel: "BSCS & BSIT",
    createdByRole: "coordinator",
    createdAt: "2026-10-01T08:00:00Z",
  },
  {
    id: "sch-3",
    title: "Capstone 1 Proposal Defense Panel — Batch A",
    description:
      "Oral proposal defense and ISO 25010 test plan review for endorsed BSIT groups.",
    date: "2026-10-19",
    time: "10:00 AM – 11:30 AM",
    location: "CCS Auditorium / Room 201",
    color: "#E11D48",
    priorityLabel: "Urgent / Defense",
    audience: "both",
    calendarScope: "BSIT",
    groupLabel: "Group 2 · BSIT",
    createdByRole: "coordinator",
    createdAt: "2026-10-02T08:00:00Z",
  },
  {
    id: "sch-4",
    title: "Thesis 2 Mock Defense & Rubric Scoring",
    description:
      "Mock defense dry run and experimental benchmark verification with adviser panel.",
    date: "2026-10-20",
    time: "3:00 PM – 4:30 PM",
    location: "CS Seminar Room 204",
    color: "#7C3AED",
    priorityLabel: "Coordinator Notice",
    audience: "both",
    calendarScope: "BSCS",
    groupLabel: "Group 3 · BSCS",
    createdByRole: "coordinator",
    createdAt: "2026-10-03T08:00:00Z",
  },
  {
    id: "sch-5",
    title: "Signed ACF #4 Submission",
    description:
      "Upload signed consultation scan for Week 6 adviser meeting in ACF Tracker.",
    date: "2026-10-24",
    time: "5:00 PM",
    location: "Gabay ACF Tracker",
    color: "#10B981",
    priorityLabel: "Milestone / Review",
    audience: "student",
    calendarScope: "ALL",
    groupLabel: "All Students",
    createdByRole: "coordinator",
    createdAt: "2026-10-04T08:00:00Z",
  },
  {
    id: "sch-6",
    title: "Post-Defense Clearance & Term Advancement Window",
    description:
      "Coordinator verification window for post-defense clearance and advancing endorsed groups.",
    date: "2026-10-27",
    time: "8:00 AM – 5:00 PM",
    location: "Program Coordinator Office",
    color: "#334155",
    priorityLabel: "General",
    audience: "adviser",
    calendarScope: "ALL",
    groupLabel: "Advisers & Coordinator",
    createdByRole: "coordinator",
    createdAt: "2026-10-04T08:00:00Z",
  },
  {
    id: "sch-7",
    title: "Chapters 1–3 Draft Walkthrough",
    description:
      "Full manuscript walkthrough covering SOP alignment, RRL synthesis, and Chapter 3 methodology.",
    date: "2026-10-28",
    time: "1:30 PM – 2:30 PM",
    location: "CCS Faculty Room 302",
    color: "#0EA5E9",
    priorityLabel: "Weekly Consultation",
    audience: "both",
    calendarScope: "BSCS",
    groupLabel: "Group 1 · BSCS",
    createdByRole: "coordinator",
    createdAt: "2026-10-05T08:00:00Z",
  },
];

const INITIAL_NOTIFICATIONS: PortalNotification[] = [
  {
    id: "notif-1",
    title: "Dr. Elena Santos left feedback on Draft v3",
    message:
      "Chapter 1 — Statement of the Problem · Minor revision requested",
    targetRoles: ["student", "adviser", "coordinator"],
    read: false,
    createdAt: "2026-10-26T09:15:00Z",
    color: "#0EA5E9",
  },
  {
    id: "notif-2",
    title: "ACF #3 marked Returned",
    message: "Please re-upload full-page scan with visible signature.",
    targetRoles: ["student", "adviser", "coordinator"],
    read: false,
    createdAt: "2026-10-25T16:40:00Z",
    color: "#E11D48",
  },
];

const INITIAL_INBOX: InboxMessage[] = [
  {
    id: "msg-1",
    senderId: PREVIEW_USERS.adviser.id,
    senderName: PREVIEW_USERS.adviser.full_name,
    senderEmail: PREVIEW_USERS.adviser.email,
    senderRole: "adviser",
    recipientId: PREVIEW_USERS.student.id,
    recipientName: PREVIEW_USERS.student.full_name,
    recipientEmail: PREVIEW_USERS.student.email,
    recipientRole: "student",
    subject: "Chapters 1–3 Revision Notes",
    body: "Please tighten Specific Objective #2 with millisecond retrieval targets before Friday's consultation.",
    read: false,
    createdAt: "2026-10-26T10:15:00Z",
  },
  {
    id: "msg-2",
    senderId: PREVIEW_USERS.coordinator.id,
    senderName: PREVIEW_USERS.coordinator.full_name,
    senderEmail: PREVIEW_USERS.coordinator.email,
    senderRole: "coordinator",
    recipientId: PREVIEW_USERS.adviser.id,
    recipientName: PREVIEW_USERS.adviser.full_name,
    recipientEmail: PREVIEW_USERS.adviser.email,
    recipientRole: "adviser",
    subject: "Proposal Defense Panel Schedule",
    body: "Please review the October endorsement cutoff and confirm your advisee groups by Oct 18.",
    read: false,
    createdAt: "2026-10-25T08:30:00Z",
  },
];

function audienceToRoles(audience: ScheduleAudience): RoleName[] {
  if (audience === "both") return ["adviser", "student"];
  if (audience === "adviser") return ["adviser"];
  if (audience === "student") return ["student"];
  return ["coordinator"];
}

function readStored<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

interface PortalStoreContextValue {
  schedules: ScheduleEventItem[];
  notifications: PortalNotification[];
  inboxMessages: InboxMessage[];
  groupsCatalog: GroupDetail[];
  sharedTasks: WeeklyTask[];
  customWeeks: CustomWeek[];
  setGroupsCatalog: React.Dispatch<React.SetStateAction<GroupDetail[]>>;
  setSharedTasks: React.Dispatch<React.SetStateAction<WeeklyTask[]>>;
  addSchedule: (
    item: Omit<ScheduleEventItem, "id" | "createdAt">
  ) => ScheduleEventItem;
  updateSchedule: (
    id: string,
    patch: Partial<Omit<ScheduleEventItem, "id" | "createdAt">>
  ) => void;
  deleteSchedule: (id: string) => void;
  pushNotification: (
    notif: Omit<PortalNotification, "id" | "read" | "createdAt">
  ) => void;
  markNotificationRead: (id: string, read?: boolean) => void;
  markAllNotificationsRead: (role?: RoleName) => void;
  removeNotification: (id: string) => void;
  removeNotifications: (ids: string[]) => void;
  removeAllNotifications: (role?: RoleName) => void;
  sendInboxMessage: (params: {
    sender: UserProfile;
    recipient: UserProfile;
    subject: string;
    body: string;
  }) => InboxMessage;
  markInboxRead: (id: string, read?: boolean) => void;
  markAllInboxRead: (user?: UserProfile | null) => void;
  removeInboxMessage: (id: string) => void;
  removeInboxMessages: (ids: string[]) => void;
  removeAllInboxMessages: (user?: UserProfile | null) => void;
  addSharedTask: (task: WeeklyTask) => void;
  updateSharedTask: (taskId: string, patch: Partial<WeeklyTask>) => void;
  deleteSharedTask: (taskId: string) => void;
  addCustomWeek: (weekNumber: number, label: string) => void;
  updateCustomWeek: (weekNumber: number, label: string) => void;
}

const PortalStoreContext = createContext<PortalStoreContextValue | null>(null);

export function PortalStoreProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [schedules, setSchedules] = useState<ScheduleEventItem[]>(() =>
    readStored(SCHEDULES_STORAGE_KEY, INITIAL_SCHEDULES)
  );
  const [notifications, setNotifications] = useState<PortalNotification[]>(() =>
    readStored(NOTIFS_STORAGE_KEY, INITIAL_NOTIFICATIONS)
  );
  const [inboxMessages, setInboxMessages] = useState<InboxMessage[]>(() =>
    readStored(INBOX_STORAGE_KEY, INITIAL_INBOX)
  );
  const [groupsCatalog, setGroupsCatalog] = useState<GroupDetail[]>(() =>
    readStored(GROUPS_STORAGE_KEY, PREVIEW_GROUPS_CATALOG)
  );
  const [sharedTasks, setSharedTasks] = useState<WeeklyTask[]>(() =>
    readStored(TASKS_STORAGE_KEY, PREVIEW_TASKS)
  );
  const [customWeeks, setCustomWeeks] = useState<CustomWeek[]>(() =>
    readStored(WEEKS_STORAGE_KEY, INITIAL_WEEKS)
  );

  useEffect(() => {
    if (typeof window === "undefined") return;
    window.localStorage.setItem(
      SCHEDULES_STORAGE_KEY,
      JSON.stringify(schedules)
    );
  }, [schedules]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    window.localStorage.setItem(
      NOTIFS_STORAGE_KEY,
      JSON.stringify(notifications)
    );
  }, [notifications]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    window.localStorage.setItem(
      INBOX_STORAGE_KEY,
      JSON.stringify(inboxMessages)
    );
  }, [inboxMessages]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    window.localStorage.setItem(
      GROUPS_STORAGE_KEY,
      JSON.stringify(groupsCatalog)
    );
  }, [groupsCatalog]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    window.localStorage.setItem(TASKS_STORAGE_KEY, JSON.stringify(sharedTasks));
  }, [sharedTasks]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    window.localStorage.setItem(WEEKS_STORAGE_KEY, JSON.stringify(customWeeks));
  }, [customWeeks]);

  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (!e.newValue) return;
      try {
        if (e.key === SCHEDULES_STORAGE_KEY) setSchedules(JSON.parse(e.newValue));
        else if (e.key === NOTIFS_STORAGE_KEY) setNotifications(JSON.parse(e.newValue));
        else if (e.key === INBOX_STORAGE_KEY) setInboxMessages(JSON.parse(e.newValue));
        else if (e.key === GROUPS_STORAGE_KEY) setGroupsCatalog(JSON.parse(e.newValue));
        else if (e.key === TASKS_STORAGE_KEY) setSharedTasks(JSON.parse(e.newValue));
        else if (e.key === WEEKS_STORAGE_KEY) setCustomWeeks(JSON.parse(e.newValue));
      } catch {
        // ignore malformed storage
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const pushNotification = (
    input: Omit<PortalNotification, "id" | "read" | "createdAt">
  ) => {
    const notif: PortalNotification = {
      ...input,
      id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      read: false,
      createdAt: new Date().toISOString(),
    };
    setNotifications((prev) => [notif, ...prev]);
  };

  const pushScheduleNotification = (
    actionLabel: "New Schedule Added" | "Schedule Updated" | "Schedule Removed",
    ev: Pick<
      ScheduleEventItem,
      "title" | "date" | "time" | "audience" | "calendarScope" | "color"
    >
  ) => {
    pushNotification({
      title: `${actionLabel}: ${ev.title}`,
      message: `${ev.date} · ${ev.time} (${ev.calendarScope} calendar)`,
      targetRoles: audienceToRoles(ev.audience),
      color: ev.color,
    });
  };

  const addSchedule = (
    item: Omit<ScheduleEventItem, "id" | "createdAt">
  ): ScheduleEventItem => {
    const created: ScheduleEventItem = {
      ...item,
      id: `sch-${Date.now()}`,
      createdAt: new Date().toISOString(),
    };
    setSchedules((prev) => [...prev, created]);
    pushScheduleNotification("New Schedule Added", created);
    return created;
  };

  const updateSchedule = (
    id: string,
    patch: Partial<Omit<ScheduleEventItem, "id" | "createdAt">>
  ) => {
    setSchedules((prev) => {
      const next = prev.map((s) => (s.id === id ? { ...s, ...patch } : s));
      const updated = next.find((s) => s.id === id);
      if (updated) pushScheduleNotification("Schedule Updated", updated);
      return next;
    });
  };

  const deleteSchedule = (id: string) => {
    setSchedules((prev) => {
      const target = prev.find((s) => s.id === id);
      if (target) pushScheduleNotification("Schedule Removed", target);
      return prev.filter((s) => s.id !== id);
    });
  };

  const markNotificationRead = (id: string, read = true) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, read } : n))
    );
  };

  const markAllNotificationsRead = (role?: RoleName) => {
    setNotifications((prev) =>
      prev.map((n) =>
        !role || n.targetRoles.includes(role) ? { ...n, read: true } : n
      )
    );
  };

  const removeNotification = (id: string) => {
    setNotifications((prev) => prev.filter((n) => n.id !== id));
  };

  const removeNotifications = (ids: string[]) => {
    const idSet = new Set(ids);
    setNotifications((prev) => prev.filter((n) => !idSet.has(n.id)));
  };

  const removeAllNotifications = (role?: RoleName) => {
    if (!role) {
      setNotifications([]);
      return;
    }
    setNotifications((prev) =>
      prev.filter((n) => !n.targetRoles.includes(role))
    );
  };

  const sendInboxMessage = ({
    sender,
    recipient,
    subject,
    body,
  }: {
    sender: UserProfile;
    recipient: UserProfile;
    subject: string;
    body: string;
  }): InboxMessage => {
    const msg: InboxMessage = {
      id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      senderId: sender.id,
      senderName: sender.full_name,
      senderEmail: sender.email,
      senderRole: sender.role,
      recipientId: recipient.id,
      recipientName: recipient.full_name,
      recipientEmail: recipient.email,
      recipientRole: recipient.role,
      subject: subject.trim(),
      body: body.trim(),
      read: false,
      createdAt: new Date().toISOString(),
    };
    setInboxMessages((prev) => [msg, ...prev]);
    return msg;
  };

  const markInboxRead = (id: string, read = true) => {
    setInboxMessages((prev) =>
      prev.map((m) => (m.id === id ? { ...m, read } : m))
    );
  };

  const markAllInboxRead = (user?: UserProfile | null) => {
    setInboxMessages((prev) =>
      prev.map((m) =>
        !user || m.recipientEmail === user.email || m.recipientRole === user.role
          ? { ...m, read: true }
          : m
      )
    );
  };

  const removeInboxMessage = (id: string) => {
    setInboxMessages((prev) => prev.filter((m) => m.id !== id));
  };

  const removeInboxMessages = (ids: string[]) => {
    const idSet = new Set(ids);
    setInboxMessages((prev) => prev.filter((m) => !idSet.has(m.id)));
  };

  const removeAllInboxMessages = (user?: UserProfile | null) => {
    if (!user) {
      setInboxMessages([]);
      return;
    }
    setInboxMessages((prev) =>
      prev.filter(
        (m) =>
          m.recipientEmail !== user.email &&
          m.recipientRole !== user.role &&
          m.senderEmail !== user.email
      )
    );
  };

  const addSharedTask = (task: WeeklyTask) => {
    setSharedTasks((prev) => [...prev, task]);
  };

  const updateSharedTask = (taskId: string, patch: Partial<WeeklyTask>) => {
    setSharedTasks((prev) => {
      const next = prev.map((t) => (t.id === taskId ? { ...t, ...patch } : t));
      const updated = next.find((t) => t.id === taskId);
      if (updated && patch.status === "done") {
        pushNotification({
          title: `Task Completed: ${updated.title}`,
          message: `Completed by ${updated.assigned_to_name || "Group member"} · Week ${updated.week_number}`,
          targetRoles: ["adviser"],
          color: "#157347",
        });
      }
      return next;
    });
  };

  const deleteSharedTask = (taskId: string) => {
    setSharedTasks((prev) => prev.filter((t) => t.id !== taskId));
  };

  const addCustomWeek = (weekNumber: number, label: string) => {
    setCustomWeeks((prev) => {
      if (prev.some((w) => w.weekNumber === weekNumber)) {
        return prev.map((w) =>
          w.weekNumber === weekNumber ? { ...w, label } : w
        );
      }
      return [...prev, { weekNumber, label }].sort(
        (a, b) => a.weekNumber - b.weekNumber
      );
    });
  };

  const updateCustomWeek = (weekNumber: number, label: string) => {
    setCustomWeeks((prev) =>
      prev.map((w) => (w.weekNumber === weekNumber ? { ...w, label } : w))
    );
  };

  return (
    <PortalStoreContext.Provider
      value={{
        schedules,
        notifications,
        inboxMessages,
        groupsCatalog,
        sharedTasks,
        customWeeks,
        setGroupsCatalog,
        setSharedTasks,
        addSchedule,
        updateSchedule,
        deleteSchedule,
        pushNotification,
        markNotificationRead,
        markAllNotificationsRead,
        removeNotification,
        removeNotifications,
        removeAllNotifications,
        sendInboxMessage,
        markInboxRead,
        markAllInboxRead,
        removeInboxMessage,
        removeInboxMessages,
        removeAllInboxMessages,
        addSharedTask,
        updateSharedTask,
        deleteSharedTask,
        addCustomWeek,
        updateCustomWeek,
      }}
    >
      {children}
    </PortalStoreContext.Provider>
  );
}

export function usePortalStore(): PortalStoreContextValue {
  const ctx = useContext(PortalStoreContext);
  if (!ctx) {
    throw new Error("usePortalStore must be used inside PortalStoreProvider");
  }
  return ctx;
}
