export type RoleName = "student" | "adviser" | "coordinator";
export type ProgramType = "BSCS" | "BSIT";
export type CurriculumTerm =
  | "methods_of_research"
  | "thesis_1"
  | "thesis_2"
  | "capstone_1"
  | "capstone_2";
export type TermStatus =
  | "in_progress"
  | "under_review"
  | "endorsed_for_defense"
  | "defense_cleared"
  | "archived";
export type FsmAction =
  | "submit_for_review"
  | "endorse_for_defense"
  | "revoke_endorsement"
  | "verify_defense_clearance"
  | "advance_term"
  | "archive_project"
  | "rollback";

export type MilestoneStatus =
  | "not_started"
  | "in_progress"
  | "completed"
  | "delayed";
export type TaskStatus = "todo" | "in_progress" | "for_review" | "done";
export type ManuscriptStatus =
  | "submitted"
  | "under_review"
  | "revision_required"
  | "approved";
export type FeedbackDecision =
  | "comment"
  | "minor_revision"
  | "major_revision"
  | "approved";
export type AcfVerificationStatus = "pending" | "verified" | "rejected";
export type AttendanceStatus = "present" | "partial" | "absent";

export const TERM_LABELS: Record<CurriculumTerm, string> = {
  methods_of_research: "Methods of Research",
  thesis_1: "Thesis 1",
  thesis_2: "Thesis 2",
  capstone_1: "Capstone 1",
  capstone_2: "Capstone 2",
};

export const STATUS_LABELS: Record<TermStatus, string> = {
  in_progress: "In Progress",
  under_review: "Submitted for Review",
  endorsed_for_defense: "Endorsed / Ready for Defense",
  defense_cleared: "Post-Defense Cleared",
  archived: "Archived / Completed",
};

export interface UserProfile {
  id: string;
  email: string;
  full_name: string;
  role: RoleName;
  institutional_id?: string | null;
  program?: ProgramType | null;
  is_active: boolean;
  created_at?: string | null;
}

export interface GroupSummary {
  id: string;
  group_code: string;
  title: string;
  program: ProgramType;
  section?: string | null;
  academic_year: string;
  current_term: CurriculumTerm;
  current_term_label: string;
  term_status: TermStatus;
  term_status_label: string;
}

export interface AuthMeResponse {
  user: UserProfile;
  groups: GroupSummary[];
}

export interface GroupMember {
  id: string;
  student_id: string;
  full_name: string;
  email: string;
  institutional_id?: string | null;
  is_leader: boolean;
  joined_at: string;
}

export interface GroupDetail {
  id: string;
  group_code: string;
  title: string;
  abstract?: string | null;
  program: ProgramType;
  section?: string | null;
  academic_year: string;
  current_term: CurriculumTerm;
  current_term_label: string;
  term_status: TermStatus;
  term_status_label: string;
  adviser_id?: string | null;
  adviser_name?: string | null;
  adviser_email?: string | null;
  coordinator_id?: string | null;
  endorsed_at?: string | null;
  archived_at?: string | null;
  created_at: string;
  updated_at: string;
  members: GroupMember[];
}

export interface TrackStep {
  term: CurriculumTerm;
  label: string;
  state: "completed" | "current" | "upcoming";
}

export interface FsmPrerequisites {
  has_uploaded_draft: boolean;
  uploaded_drafts_count: number;
  has_verified_acf: boolean;
  verified_acfs_count: number;
}

export interface FsmState {
  group_id: string;
  program: ProgramType;
  current_term: CurriculumTerm;
  current_term_label: string;
  term_status: TermStatus;
  term_status_label: string;
  next_term: CurriculumTerm | null;
  next_term_label: string | null;
  is_final_term: boolean;
  allowed_actions: FsmAction[];
  prerequisites?: FsmPrerequisites | null;
  track: TrackStep[];
}

export interface FsmTransition {
  id: string;
  group_id: string;
  from_term: CurriculumTerm;
  to_term: CurriculumTerm;
  from_status: TermStatus;
  to_status: TermStatus;
  action: FsmAction;
  performed_by: string;
  performed_by_name?: string | null;
  actor_role: string;
  post_defense_cleared: boolean;
  remarks?: string | null;
  created_at: string;
}

export interface Milestone {
  id: string;
  group_id: string;
  term: CurriculumTerm;
  title: string;
  description?: string | null;
  start_date: string;
  end_date: string;
  status: MilestoneStatus;
  progress_percent: number;
  sort_order: number;
  color?: string | null;
  created_by?: string | null;
  created_at: string;
  updated_at: string;
}

export interface WeeklyTask {
  id: string;
  group_id: string;
  milestone_id?: string | null;
  milestone_title?: string | null;
  term: CurriculumTerm;
  week_number: number;
  week_start_date?: string | null;
  title: string;
  description?: string | null;
  assigned_to?: string | null;
  assigned_to_name?: string | null;
  assignees?: { id: string; full_name: string }[];
  status: TaskStatus;
  due_date?: string | null;
  completed_at?: string | null;
  created_by?: string | null;
  created_at: string;
  updated_at: string;
}

export interface AdviseeObservation {
  id: string;
  group_id: string;
  adviser_id: string;
  adviser_name?: string | null;
  term: CurriculumTerm;
  week_number: number;
  observation_date: string;
  attendance_status: AttendanceStatus;
  progress_rating?: number | null;
  notes: string;
  action_items?: string | null;
  created_at: string;
  updated_at: string;
}

export interface ManuscriptVersion {
  id: string;
  group_id: string;
  term: CurriculumTerm;
  version_number: number;
  chapter_scope: string;
  file_name: string;
  storage_path: string;
  mime_type: string;
  file_size_bytes: number;
  checksum_sha256?: string | null;
  has_extracted_text?: boolean;
  extracted_word_count?: number;
  extraction_warning?: string | null;
  submission_notes?: string | null;
  status: ManuscriptStatus;
  uploaded_by: string;
  uploaded_by_name?: string | null;
  feedback_count: number;
  created_at: string;
}

export interface ManuscriptExtractedText {
  version_id: string;
  version_number: number;
  file_name: string;
  chapter_scope: string;
  extracted_text: string;
  word_count: number;
}

export interface AdviserFeedback {
  id: string;
  manuscript_version_id: string;
  group_id: string;
  adviser_id: string;
  adviser_name?: string | null;
  chapter?: string | null;
  section_type?: string | null;
  decision: FeedbackDecision;
  comments: string;
  is_resolved: boolean;
  resolved_at?: string | null;
  created_at: string;
  updated_at: string;
}

export interface AcfRecord {
  id: string;
  group_id: string;
  term: CurriculumTerm;
  consultation_number: number;
  consultation_date: string;
  topic_summary: string;
  file_name: string;
  storage_path: string;
  mime_type: string;
  file_size_bytes: number;
  uploaded_by: string;
  uploaded_by_name?: string | null;
  verification_status: AcfVerificationStatus;
  verified_by?: string | null;
  verified_by_name?: string | null;
  verified_at?: string | null;
  verification_remarks?: string | null;
  created_at: string;
  updated_at: string;
}

export interface ResearchStandard {
  id: string;
  program: "BSCS" | "BSIT" | "ALL";
  term?: CurriculumTerm | null;
  chapter: string;
  section_type: string;
  criterion: string;
  description: string;
  rubric_weight: number;
  is_mandatory: boolean;
  sort_order: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface StandardEvaluationFinding {
  standard_id: string;
  program_scope: string;
  chapter: string;
  section_type: string;
  criterion: string;
  standard_description: string;
  rubric_weight: number;
  is_mandatory: boolean;
  status: "mock_pass" | "mock_needs_review";
  feedback: string;
  suggested_action: string;
}

export interface RetrievedStandardUsed {
  standard_id: string;
  program_scope: string;
  chapter: string;
  section_type: string;
  criterion: string;
  description: string;
  rubric_weight: number;
  is_mandatory: boolean;
}

export interface EvaluationAnalyzeResponse {
  model: string;
  is_mock: boolean;
  retrieval_mode: string;
  group_id: string;
  manuscript_version_id?: string | null;
  program: ProgramType;
  term?: CurriculumTerm | null;
  chapter: string;
  section_type: string;
  excerpt_word_count: number;
  matched_standards_count: number;
  strengths: string[];
  missing_elements: string[];
  alignment_notes: string[];
  retrieved_standards_used: RetrievedStandardUsed[];
  findings: StandardEvaluationFinding[];
  assembled_prompt_preview?: string;
  summary: string;
  analyzed_at: string;
}

export interface GroupAnalytics {
  group_id: string;
  group_code: string;
  title: string;
  program: ProgramType;
  current_term: CurriculumTerm;
  term_status: TermStatus;
  milestones: {
    total: number;
    not_started: number;
    in_progress: number;
    completed: number;
    delayed: number;
    average_progress_percent: number;
  };
  weekly_tasks: {
    total: number;
    todo: number;
    in_progress: number;
    for_review: number;
    done: number;
    completion_rate_percent: number;
  };
  acfs: {
    total_uploaded: number;
    verified: number;
    pending: number;
    rejected: number;
    verification_rate_percent: number;
  };
  manuscript_versions_count: number;
  observations_count: number;
}

export interface OverviewAnalytics {
  total_groups: number;
  by_program: Record<string, number>;
  by_term: Record<string, number>;
  by_status: Record<string, number>;
  groups: GroupAnalytics[];
}

export type ScheduleAudience = "both" | "adviser" | "student" | "coordinator";
export type ScheduleCalendarScope = "ALL" | "BSCS" | "BSIT";

export interface ScheduleEventItem {
  id: string;
  title: string;
  description: string;
  date: string; // YYYY-MM-DD
  time: string;
  location: string;
  color: string;
  priorityLabel: string;
  audience: ScheduleAudience;
  calendarScope: ScheduleCalendarScope;
  groupLabel?: string;
  createdByRole: RoleName;
  createdAt: string;
}

export interface PortalNotification {
  id: string;
  title: string;
  message: string;
  targetRoles: RoleName[];
  read: boolean;
  createdAt: string;
  color?: string;
}

export interface InboxMessage {
  id: string;
  senderId: string;
  senderName: string;
  senderEmail: string;
  senderRole: RoleName;
  recipientId: string;
  recipientName: string;
  recipientEmail: string;
  recipientRole: RoleName;
  subject: string;
  body: string;
  read: boolean;
  createdAt: string;
}

export interface CustomWeek {
  weekNumber: number;
  label: string;
}
