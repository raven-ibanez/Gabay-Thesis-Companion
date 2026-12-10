import { getSupabaseBrowserClient } from "./supabase-browser";
import type {
  AcfRecord,
  AdviseeObservation,
  AdviserFeedback,
  AuthMeResponse,
  CurriculumTerm,
  EvaluationAnalyzeResponse,
  FeedbackDecision,
  FsmState,
  FsmTransition,
  GroupAnalytics,
  GroupDetail,
  ManuscriptExtractedText,
  ManuscriptStatus,
  ManuscriptVersion,
  Milestone,
  MilestoneStatus,
  OverviewAnalytics,
  ProgramType,
  ResearchStandard,
  RoleName,
  TaskStatus,
  UserProfile,
  WeeklyTask,
} from "./types";

/**
 * Typed FastAPI REST client.
 * Uses NEXT_PUBLIC_API_URL (default: http://localhost:8000/api).
 * No business logic, FSM rules, or database queries run in Next.js.
 */
const API_URL =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") ||
  "http://localhost:8000/api";

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function getAccessToken(): Promise<string> {
  const supabase = getSupabaseBrowserClient();
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) {
    throw new ApiError("Not authenticated. Please sign in.", 401);
  }
  return token;
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = await getAccessToken();
  const headers = new Headers(options.headers);
  headers.set("Authorization", `Bearer ${token}`);

  if (!(options.body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const res = await fetch(`${API_URL}${normalizedPath}`, {
    ...options,
    headers,
    cache: "no-store",
  });

  if (res.status === 204) {
    return undefined as T;
  }

  if (!res.ok) {
    let detail = `Request failed (${res.status})`;
    try {
      const errBody = await res.json();
      detail = errBody.detail || JSON.stringify(errBody);
    } catch {
      // ignore non-json error body
    }
    throw new ApiError(detail, res.status);
  }

  return res.json() as Promise<T>;
}

export const api = {
  // Health
  health: async () => {
    const res = await fetch(`${API_URL}/health`, { cache: "no-store" });
    return res.json();
  },

  // Auth & Users
  getMe: () => request<AuthMeResponse>("/auth/me"),
  listUsers: (params?: {
    role?: RoleName;
    program?: ProgramType;
    search?: string;
  }) => {
    const qs = new URLSearchParams();
    if (params?.role) qs.set("role", params.role);
    if (params?.program) qs.set("program", params.program);
    if (params?.search) qs.set("search", params.search);
    const suffix = qs.toString() ? `?${qs.toString()}` : "";
    return request<UserProfile[]>(`/users${suffix}`);
  },
  createUser: (payload: {
    email: string;
    password: string;
    full_name: string;
    role: RoleName;
    institutional_id?: string;
    program?: ProgramType | null;
  }) =>
    request<UserProfile>("/users", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  updateUser: (
    userId: string,
    payload: Partial<{
      full_name: string;
      role: RoleName;
      program: ProgramType;
      is_active: boolean;
    }>
  ) =>
    request<UserProfile>(`/users/${userId}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),

  // Groups
  listGroups: (params?: { program?: ProgramType; archived_only?: boolean }) => {
    const qs = new URLSearchParams();
    if (params?.program) qs.set("program", params.program);
    if (params?.archived_only) qs.set("archived_only", "true");
    const suffix = qs.toString() ? `?${qs.toString()}` : "";
    return request<GroupDetail[]>(`/groups${suffix}`);
  },
  getGroup: (groupId: string) => request<GroupDetail>(`/groups/${groupId}`),
  createGroup: (payload: {
    group_code: string;
    title: string;
    abstract?: string;
    program: ProgramType;
    academic_year: string;
    adviser_id?: string | null;
    student_ids?: string[];
    leader_student_id?: string | null;
  }) =>
    request<GroupDetail>("/groups", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  addGroupMember: (groupId: string, studentId: string, isLeader = false) =>
    request<GroupDetail>(`/groups/${groupId}/members`, {
      method: "POST",
      body: JSON.stringify({ student_id: studentId, is_leader: isLeader }),
    }),
  assignAdviser: (groupId: string, adviserId: string | null) =>
    request<GroupDetail>(`/groups/${groupId}/adviser`, {
      method: "PATCH",
      body: JSON.stringify({ adviser_id: adviserId }),
    }),

  // FSM Lifecycle
  getFsmState: (groupId: string) =>
    request<FsmState>(`/groups/${groupId}/fsm/state`),
  listFsmTransitions: (groupId: string) =>
    request<FsmTransition[]>(`/groups/${groupId}/fsm/transitions`),
  submitForReview: (groupId: string, remarks?: string) =>
    request<FsmTransition>(`/groups/${groupId}/fsm/submit-for-review`, {
      method: "POST",
      body: JSON.stringify({ remarks }),
    }),
  endorseGroup: (groupId: string, remarks?: string) =>
    request<FsmTransition>(`/groups/${groupId}/fsm/endorse`, {
      method: "POST",
      body: JSON.stringify({ remarks }),
    }),
  revokeEndorsement: (groupId: string, remarks: string) =>
    request<FsmTransition>(`/groups/${groupId}/fsm/revoke-endorsement`, {
      method: "POST",
      body: JSON.stringify({ remarks }),
    }),
  advanceGroupTerm: (
    groupId: string,
    postDefenseCleared: boolean,
    remarks?: string
  ) =>
    request<FsmTransition>(`/groups/${groupId}/fsm/advance`, {
      method: "POST",
      body: JSON.stringify({
        post_defense_cleared: postDefenseCleared,
        remarks,
      }),
    }),
  archiveGroup: (
    groupId: string,
    postDefenseCleared: boolean,
    remarks?: string
  ) =>
    request<FsmTransition>(`/groups/${groupId}/fsm/archive`, {
      method: "POST",
      body: JSON.stringify({
        post_defense_cleared: postDefenseCleared,
        remarks,
      }),
    }),
  rollbackGroup: (
    groupId: string,
    reason: string,
    rollbackToPreviousTerm = false
  ) =>
    request<FsmTransition>(`/groups/${groupId}/fsm/rollback`, {
      method: "POST",
      body: JSON.stringify({
        reason,
        rollback_to_previous_term: rollbackToPreviousTerm,
      }),
    }),

  // Gantt Milestones
  listMilestones: (groupId: string, term?: CurriculumTerm) => {
    const suffix = term ? `?term=${term}` : "";
    return request<Milestone[]>(`/groups/${groupId}/milestones${suffix}`);
  },
  createMilestone: (
    groupId: string,
    payload: {
      title: string;
      description?: string;
      start_date: string;
      end_date: string;
      status?: MilestoneStatus;
      progress_percent?: number;
      sort_order?: number;
    }
  ) =>
    request<Milestone>(`/groups/${groupId}/milestones`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  updateMilestone: (
    groupId: string,
    milestoneId: string,
    payload: Partial<{
      title: string;
      description: string;
      start_date: string;
      end_date: string;
      status: MilestoneStatus;
      progress_percent: number;
    }>
  ) =>
    request<Milestone>(`/groups/${groupId}/milestones/${milestoneId}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),
  deleteMilestone: (groupId: string, milestoneId: string) =>
    request<void>(`/groups/${groupId}/milestones/${milestoneId}`, {
      method: "DELETE",
    }),

  // Weekly Tasks
  listTasks: (groupId: string, term?: CurriculumTerm) => {
    const suffix = term ? `?term=${term}` : "";
    return request<WeeklyTask[]>(`/groups/${groupId}/tasks${suffix}`);
  },
  createTask: (
    groupId: string,
    payload: {
      title: string;
      description?: string;
      week_number: number;
      milestone_id?: string | null;
      assigned_to?: string | null;
      due_date?: string | null;
      status?: TaskStatus;
    }
  ) =>
    request<WeeklyTask>(`/groups/${groupId}/tasks`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  updateTask: (
    groupId: string,
    taskId: string,
    payload: Partial<{
      title: string;
      status: TaskStatus;
      week_number: number;
      assigned_to: string | null;
      due_date: string | null;
    }>
  ) =>
    request<WeeklyTask>(`/groups/${groupId}/tasks/${taskId}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),
  deleteTask: (groupId: string, taskId: string) =>
    request<void>(`/groups/${groupId}/tasks/${taskId}`, {
      method: "DELETE",
    }),

  // Advisee Observations
  listObservations: (groupId: string) =>
    request<AdviseeObservation[]>(`/groups/${groupId}/observations`),
  createObservation: (
    groupId: string,
    payload: {
      week_number: number;
      observation_date?: string;
      attendance_status: "present" | "partial" | "absent";
      progress_rating?: number;
      notes: string;
      action_items?: string;
    }
  ) =>
    request<AdviseeObservation>(`/groups/${groupId}/observations`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  // Manuscripts & Feedback
  listManuscripts: (groupId: string) =>
    request<ManuscriptVersion[]>(`/groups/${groupId}/manuscripts`),
  uploadManuscript: (groupId: string, formData: FormData) =>
    request<ManuscriptVersion>(`/groups/${groupId}/manuscripts`, {
      method: "POST",
      body: formData,
    }),
  getManuscriptDownloadUrl: (groupId: string, versionId: string) =>
    request<{ url: string; expires_in: number; file_name: string }>(
      `/groups/${groupId}/manuscripts/${versionId}/download-url`
    ),
  getManuscriptExtractedText: (groupId: string, versionId: string) =>
    request<ManuscriptExtractedText>(
      `/groups/${groupId}/manuscripts/${versionId}/extracted-text`
    ),
  updateManuscriptStatus: (
    groupId: string,
    versionId: string,
    status: ManuscriptStatus
  ) =>
    request<ManuscriptVersion>(
      `/groups/${groupId}/manuscripts/${versionId}/status`,
      {
        method: "PATCH",
        body: JSON.stringify({ status }),
      }
    ),
  listFeedback: (groupId: string, versionId: string) =>
    request<AdviserFeedback[]>(
      `/groups/${groupId}/manuscripts/${versionId}/feedback`
    ),
  createFeedback: (
    groupId: string,
    versionId: string,
    payload: {
      chapter?: string;
      section_type?: string;
      decision: FeedbackDecision;
      comments: string;
    }
  ) =>
    request<AdviserFeedback>(
      `/groups/${groupId}/manuscripts/${versionId}/feedback`,
      {
        method: "POST",
        body: JSON.stringify(payload),
      }
    ),

  // ACFs
  listAcfs: (groupId: string) =>
    request<AcfRecord[]>(`/groups/${groupId}/acfs`),
  uploadAcf: (groupId: string, formData: FormData) =>
    request<AcfRecord>(`/groups/${groupId}/acfs`, {
      method: "POST",
      body: formData,
    }),
  getAcfDownloadUrl: (groupId: string, acfId: string) =>
    request<{ url: string; expires_in: number; file_name: string }>(
      `/groups/${groupId}/acfs/${acfId}/download-url`
    ),
  verifyAcf: (
    groupId: string,
    acfId: string,
    payload: {
      verification_status: "verified" | "rejected";
      verification_remarks?: string;
    }
  ) =>
    request<AcfRecord>(`/groups/${groupId}/acfs/${acfId}/verify`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  // Research Standards (/api/standards)
  listStandards: (params?: {
    program?: "BSCS" | "BSIT" | "ALL";
    chapter?: string;
    include_inactive?: boolean;
  }) => {
    const qs = new URLSearchParams();
    if (params?.program) qs.set("program", params.program);
    if (params?.chapter) qs.set("chapter", params.chapter);
    if (params?.include_inactive) qs.set("include_inactive", "true");
    const suffix = qs.toString() ? `?${qs.toString()}` : "";
    return request<ResearchStandard[]>(`/standards${suffix}`);
  },
  createStandard: (payload: {
    program: "BSCS" | "BSIT" | "ALL";
    term?: CurriculumTerm | null;
    chapter: string;
    section_type: string;
    criterion: string;
    description: string;
    rubric_weight: number;
    is_mandatory: boolean;
    sort_order: number;
  }) =>
    request<ResearchStandard>("/standards", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  updateStandard: (
    standardId: string,
    payload: Partial<{
      program: "BSCS" | "BSIT" | "ALL";
      term: CurriculumTerm | null;
      chapter: string;
      section_type: string;
      criterion: string;
      description: string;
      rubric_weight: number;
      is_mandatory: boolean;
      sort_order: number;
      is_active: boolean;
    }>
  ) =>
    request<ResearchStandard>(`/standards/${standardId}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),
  deleteStandard: (standardId: string) =>
    request<void>(`/standards/${standardId}`, {
      method: "DELETE",
    }),

  // Mocked Qwen 2.5 Evaluation (Deterministic SQL lookup on research_standards)
  analyzeExcerpt: (payload: {
    group_id: string;
    manuscript_version_id?: string | null;
    program: ProgramType;
    term?: CurriculumTerm | null;
    chapter: string;
    section_type: string;
    excerpt_text?: string;
  }) =>
    request<EvaluationAnalyzeResponse>("/evaluations/analyze", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  // Analytics & Reporting
  getGroupAnalytics: (groupId: string) =>
    request<GroupAnalytics>(`/groups/${groupId}/analytics`),
  getOverviewAnalytics: (params?: {
    program?: ProgramType;
    academic_year?: string;
  }) => {
    const qs = new URLSearchParams();
    if (params?.program) qs.set("program", params.program);
    if (params?.academic_year) qs.set("academic_year", params.academic_year);
    const suffix = qs.toString() ? `?${qs.toString()}` : "";
    return request<OverviewAnalytics>(`/analytics/overview${suffix}`);
  },
  downloadCsvReport: async (params?: {
    program?: ProgramType;
    academic_year?: string;
  }) => {
    const token = await getAccessToken();
    const qs = new URLSearchParams();
    if (params?.program) qs.set("program", params.program);
    if (params?.academic_year) qs.set("academic_year", params.academic_year);
    const suffix = qs.toString() ? `?${qs.toString()}` : "";
    const res = await fetch(`${API_URL}/analytics/reports/export${suffix}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) throw new ApiError("Failed to export report", res.status);
    return res.blob();
  },
};
