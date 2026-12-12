import type {
  AcfRecord,
  AdviseeObservation,
  AdviserFeedback,
  EvaluationAnalyzeResponse,
  FsmState,
  GroupAnalytics,
  GroupDetail,
  ManuscriptVersion,
  Milestone,
  ProgramType,
  RoleName,
  UserProfile,
  WeeklyTask,
} from "./types";

export const PREVIEW_USERS: Record<RoleName, UserProfile> = {
  student: {
    id: "00000000-0000-0000-0000-000000000001",
    email: "maria.reyes@gabay.edu.ph",
    full_name: "Maria Reyes",
    role: "student",
    institutional_id: "2023-01042",
    program: "BSCS",
    is_active: true,
  },
  adviser: {
    id: "00000000-0000-0000-0000-000000000002",
    email: "dr.santos@gabay.edu.ph",
    full_name: "Dr. Elena Santos",
    role: "adviser",
    institutional_id: "FAC-104",
    program: null,
    is_active: true,
  },
  coordinator: {
    id: "00000000-0000-0000-0000-000000000003",
    email: "coord.villanueva@gabay.edu.ph",
    full_name: "Prof. Marco Villanueva",
    role: "coordinator",
    institutional_id: "FAC-012",
    program: null,
    is_active: true,
  },
};

export function getPreviewGroup(program: ProgramType = "BSCS"): GroupDetail {
  const isBscs = program === "BSCS";
  return {
    id: "11111111-1111-1111-1111-111111111111",
    group_code: isBscs ? "Group 1 · BSCS-2026-01" : "Group 1 · BSIT-2026-01",
    title: isBscs
      ? "Adaptive Query Optimization for Hybrid Academic Repositories Using Rule-Based Indexing"
      : "Gabay: Integrated Capstone & Research Workflow Management Portal for CCS",
    abstract: isBscs
      ? "An empirical study evaluating deterministic indexing heuristics for academic manuscript retrieval without dense vector overhead."
      : "A web-based lifecycle governance and compliance tracking system designed for BSIT capstone teams, advisers, and coordinators.",
    program,
    section: isBscs ? "BSCS-4A" : "BSIT-4A",
    academic_year: "2026-2027",
    current_term: isBscs ? "thesis_1" : "capstone_1",
    current_term_label: isBscs ? "Thesis 1" : "Capstone 1",
    term_status: "in_progress",
    term_status_label: "In Progress",
    adviser_id: PREVIEW_USERS.adviser.id,
    adviser_name: "Dr. Elena Santos",
    adviser_email: "dr.santos@gabay.edu.ph",
    coordinator_id: PREVIEW_USERS.coordinator.id,
    created_at: "2026-08-15T08:00:00Z",
    updated_at: "2026-10-28T09:30:00Z",
    members: [
      {
        id: "m1",
        student_id: PREVIEW_USERS.student.id,
        full_name: "Maria Reyes",
        email: "maria.reyes@gabay.edu.ph",
        institutional_id: "2023-01042",
        is_leader: true,
        joined_at: "2026-08-15T08:00:00Z",
      },
      {
        id: "m2",
        student_id: "00000000-0000-0000-0000-000000000011",
        full_name: "Carlo Mendoza",
        email: "carlo.mendoza@gabay.edu.ph",
        institutional_id: "2023-01089",
        is_leader: false,
        joined_at: "2026-08-15T08:00:00Z",
      },
      {
        id: "m3",
        student_id: "00000000-0000-0000-0000-000000000012",
        full_name: "Althea Lim",
        email: "althea.lim@gabay.edu.ph",
        institutional_id: "2023-01114",
        is_leader: false,
        joined_at: "2026-08-15T08:00:00Z",
      },
    ],
  };
}

export function getPreviewFsmState(program: ProgramType = "BSCS"): FsmState {
  if (program === "BSIT") {
    return {
      group_id: "11111111-1111-1111-1111-111111111111",
      program: "BSIT",
      current_term: "capstone_1",
      current_term_label: "Capstone 1",
      term_status: "in_progress",
      term_status_label: "In Progress",
      next_term: "capstone_2",
      next_term_label: "Capstone 2",
      is_final_term: false,
      allowed_actions: [],
      track: [
        { term: "capstone_1", label: "Capstone 1", state: "current" },
        { term: "capstone_2", label: "Capstone 2", state: "upcoming" },
      ],
    };
  }
  return {
    group_id: "11111111-1111-1111-1111-111111111111",
    program: "BSCS",
    current_term: "thesis_1",
    current_term_label: "Thesis 1",
    term_status: "in_progress",
    term_status_label: "In Progress",
    next_term: "thesis_2",
    next_term_label: "Thesis 2",
    is_final_term: false,
    allowed_actions: [],
    track: [
      { term: "methods_of_research", label: "Methods of Research", state: "completed" },
      { term: "thesis_1", label: "Thesis 1", state: "current" },
      { term: "thesis_2", label: "Thesis 2", state: "upcoming" },
    ],
  };
}

export const PREVIEW_MILESTONES: Milestone[] = [
  {
    id: "ms-1",
    group_id: "11111111-1111-1111-1111-111111111111",
    term: "thesis_1",
    title: "Chapter 1–2 Manuscript & Literature Synthesis",
    description: "Problem formulation, scope, and thematic RRL matrix.",
    start_date: "2026-08-25",
    end_date: "2027-05-12",
    status: "in_progress",
    progress_percent: 80,
    sort_order: 1,
    created_at: "2026-08-18T00:00:00Z",
    updated_at: "2026-10-20T00:00:00Z",
  },
  {
    id: "ms-2",
    group_id: "11111111-1111-1111-1111-111111111111",
    term: "thesis_1",
    title: "Methodology & Experimental Testbed Setup",
    description: "Dataset preparation, baseline selection, and benchmark scripts.",
    start_date: "2026-09-25",
    end_date: "2027-01-22",
    status: "in_progress",
    progress_percent: 65,
    sort_order: 2,
    created_at: "2026-08-18T00:00:00Z",
    updated_at: "2026-10-20T00:00:00Z",
  },
  {
    id: "ms-3",
    group_id: "11111111-1111-1111-1111-111111111111",
    term: "thesis_1",
    title: "Core System Architecture & Prototype Implementation",
    description: "Core module coding, integration tests, and instrumentation.",
    start_date: "2026-11-26",
    end_date: "2027-04-12",
    status: "not_started",
    progress_percent: 25,
    sort_order: 3,
    created_at: "2026-08-18T00:00:00Z",
    updated_at: "2026-10-20T00:00:00Z",
  },
  {
    id: "ms-4",
    group_id: "11111111-1111-1111-1111-111111111111",
    term: "thesis_1",
    title: "Empirical Evaluation & Statistical Analysis",
    description: "Comparative evaluation runs and Chapter 4 result tables.",
    start_date: "2027-02-24",
    end_date: "2027-05-10",
    status: "not_started",
    progress_percent: 0,
    sort_order: 4,
    created_at: "2026-08-18T00:00:00Z",
    updated_at: "2026-10-20T00:00:00Z",
  },
  {
    id: "ms-5",
    group_id: "11111111-1111-1111-1111-111111111111",
    term: "thesis_1",
    title: "Pre-Defense Mock Panel & Revisions",
    description: "Adviser dry-run review and endorsement readiness check.",
    start_date: "2027-04-06",
    end_date: "2027-05-05",
    status: "not_started",
    progress_percent: 0,
    sort_order: 5,
    created_at: "2026-08-18T00:00:00Z",
    updated_at: "2026-10-20T00:00:00Z",
  },
  {
    id: "ms-6",
    group_id: "11111111-1111-1111-1111-111111111111",
    term: "thesis_1",
    title: "Final Defense & Post-Defense Clearance",
    description: "Panel presentation, revision matrix, and hardbound submission.",
    start_date: "2027-05-03",
    end_date: "2027-05-24",
    status: "not_started",
    progress_percent: 0,
    sort_order: 6,
    created_at: "2026-08-18T00:00:00Z",
    updated_at: "2026-10-20T00:00:00Z",
  },
];

export const PREVIEW_TASKS: WeeklyTask[] = [
  {
    id: "t-1",
    group_id: "11111111-1111-1111-1111-111111111111",
    milestone_id: "ms-1",
    milestone_title: "Chapter 1–2 Manuscript & Literature Synthesis",
    term: "thesis_1",
    week_number: 6,
    title: "Refine Statement of the Problem sub-questions",
    description: "Align specific objectives #2 and #3 with measurable accuracy metrics.",
    assigned_to: PREVIEW_USERS.student.id,
    assigned_to_name: "Maria Reyes, Carlo Mendoza",
    assignees: [
      { id: PREVIEW_USERS.student.id, full_name: "Maria Reyes" },
      { id: "00000000-0000-0000-0000-000000000011", full_name: "Carlo Mendoza" },
    ],
    status: "todo",
    due_date: "2026-10-30",
    created_at: "2026-10-26T08:00:00Z",
    updated_at: "2026-10-26T08:00:00Z",
  },
  {
    id: "t-2",
    group_id: "11111111-1111-1111-1111-111111111111",
    milestone_id: "ms-2",
    milestone_title: "Methodology & Experimental Testbed Setup",
    term: "thesis_1",
    week_number: 6,
    title: "Document dataset preprocessing pipeline",
    description: "Include schema normalization rules and train/test split counts.",
    assigned_to: "00000000-0000-0000-0000-000000000011",
    assigned_to_name: "Carlo Mendoza",
    status: "todo",
    due_date: "2026-10-31",
    created_at: "2026-10-26T08:00:00Z",
    updated_at: "2026-10-26T08:00:00Z",
  },
  {
    id: "t-3",
    group_id: "11111111-1111-1111-1111-111111111111",
    milestone_id: "ms-1",
    milestone_title: "Chapter 1–2 Manuscript & Literature Synthesis",
    term: "thesis_1",
    week_number: 6,
    title: "Cross-check APA 7th citations in Chapter 2",
    description: "Ensure all 22 journal citations are within the 2021–2026 window.",
    assigned_to: "00000000-0000-0000-0000-000000000012",
    assigned_to_name: "Althea Lim",
    status: "todo",
    due_date: "2026-11-01",
    created_at: "2026-10-26T08:00:00Z",
    updated_at: "2026-10-26T08:00:00Z",
  },
  {
    id: "t-4",
    group_id: "11111111-1111-1111-1111-111111111111",
    milestone_id: "ms-2",
    milestone_title: "Methodology & Experimental Testbed Setup",
    term: "thesis_1",
    week_number: 6,
    title: "Draw system architecture & ERD diagrams",
    description: "Export high-resolution SVG diagrams for Chapter 3.",
    assigned_to: PREVIEW_USERS.student.id,
    assigned_to_name: "Maria Reyes, Althea Lim",
    assignees: [
      { id: PREVIEW_USERS.student.id, full_name: "Maria Reyes" },
      { id: "00000000-0000-0000-0000-000000000012", full_name: "Althea Lim" },
    ],
    status: "in_progress",
    due_date: "2026-10-29",
    created_at: "2026-10-26T08:00:00Z",
    updated_at: "2026-10-27T08:00:00Z",
  },
  {
    id: "t-5",
    group_id: "11111111-1111-1111-1111-111111111111",
    milestone_id: "ms-2",
    milestone_title: "Methodology & Experimental Testbed Setup",
    term: "thesis_1",
    week_number: 6,
    title: "Configure PostgreSQL benchmark harness",
    description: "Record baseline latency on 50k synthetic manuscript sections.",
    assigned_to: "00000000-0000-0000-0000-000000000011",
    assigned_to_name: "Carlo Mendoza",
    status: "in_progress",
    due_date: "2026-10-30",
    created_at: "2026-10-26T08:00:00Z",
    updated_at: "2026-10-27T08:00:00Z",
  },
  {
    id: "t-6",
    group_id: "11111111-1111-1111-1111-111111111111",
    milestone_id: "ms-1",
    milestone_title: "Chapter 1–2 Manuscript & Literature Synthesis",
    term: "thesis_1",
    week_number: 6,
    title: "Submit Draft v3 of Chapters 1–3 for review",
    description: "Uploaded to Manuscripts tab; awaiting Dr. Santos comments.",
    assigned_to: PREVIEW_USERS.student.id,
    assigned_to_name: "Maria Reyes",
    status: "for_review",
    due_date: "2026-10-28",
    created_at: "2026-10-25T08:00:00Z",
    updated_at: "2026-10-28T08:00:00Z",
  },
  {
    id: "t-7",
    group_id: "11111111-1111-1111-1111-111111111111",
    milestone_id: "ms-1",
    milestone_title: "Chapter 1–2 Manuscript & Literature Synthesis",
    term: "thesis_1",
    week_number: 6,
    title: "Upload signed Consultation #4 ACF scan",
    description: "Physically signed after Oct 21 consultation session.",
    assigned_to: "00000000-0000-0000-0000-000000000012",
    assigned_to_name: "Althea Lim",
    status: "done",
    due_date: "2026-10-24",
    completed_at: "2026-10-24T11:20:00Z",
    created_at: "2026-10-21T08:00:00Z",
    updated_at: "2026-10-24T11:20:00Z",
  },
  {
    id: "t-8",
    group_id: "11111111-1111-1111-1111-111111111111",
    milestone_id: "ms-1",
    milestone_title: "Chapter 1–2 Manuscript & Literature Synthesis",
    term: "thesis_1",
    week_number: 6,
    title: "Finalize Scope & Delimitations boundary table",
    description: "Approved during Week 5 adviser consultation.",
    assigned_to: PREVIEW_USERS.student.id,
    assigned_to_name: "Maria Reyes",
    status: "done",
    due_date: "2026-10-23",
    completed_at: "2026-10-23T15:00:00Z",
    created_at: "2026-10-20T08:00:00Z",
    updated_at: "2026-10-23T15:00:00Z",
  },
  {
    id: "t-9",
    group_id: "11111111-1111-1111-1111-111111111111",
    milestone_id: "ms-2",
    milestone_title: "Methodology & Experimental Testbed Setup",
    term: "thesis_1",
    week_number: 7,
    title: "Run 50k-record indexing latency comparison",
    description: "Compare deterministic relational index against baseline B-tree scans.",
    assigned_to: "00000000-0000-0000-0000-000000000011",
    assigned_to_name: "Carlo Mendoza, Maria Reyes",
    assignees: [
      { id: "00000000-0000-0000-0000-000000000011", full_name: "Carlo Mendoza" },
      { id: PREVIEW_USERS.student.id, full_name: "Maria Reyes" },
    ],
    status: "todo",
    due_date: "2026-11-08",
    created_at: "2026-10-27T08:00:00Z",
    updated_at: "2026-10-27T08:00:00Z",
  },
  {
    id: "t-10",
    group_id: "11111111-1111-1111-1111-111111111111",
    milestone_id: "ms-1",
    milestone_title: "Chapter 1–2 Manuscript & Literature Synthesis",
    term: "thesis_1",
    week_number: 8,
    title: "Prepare Chapters 1–3 Pre-Defense Slide Deck",
    description: "Consolidate SOP, methodology flow, and evaluation criteria.",
    assigned_to: "00000000-0000-0000-0000-000000000012",
    assigned_to_name: "Althea Lim, Maria Reyes, Carlo Mendoza",
    assignees: [
      { id: "00000000-0000-0000-0000-000000000012", full_name: "Althea Lim" },
      { id: PREVIEW_USERS.student.id, full_name: "Maria Reyes" },
      { id: "00000000-0000-0000-0000-000000000011", full_name: "Carlo Mendoza" },
    ],
    status: "todo",
    due_date: "2026-11-18",
    created_at: "2026-10-27T08:00:00Z",
    updated_at: "2026-10-27T08:00:00Z",
  },
];

export const PREVIEW_MANUSCRIPTS: ManuscriptVersion[] = [
  {
    id: "mv-3",
    group_id: "11111111-1111-1111-1111-111111111111",
    term: "thesis_1",
    version_number: 3,
    chapter_scope: "Chapters 1–3 (Full Proposal)",
    file_name: "Group1_Thesis1_Chapters1to3_v3.pdf",
    storage_path: "11111111-1111-1111-1111-111111111111/thesis_1/v3_proposal.pdf",
    mime_type: "application/pdf",
    file_size_bytes: 2480120,
    submission_notes: "Revised Statement of the Problem metrics and added Chapter 3 ERD.",
    status: "under_review",
    uploaded_by: PREVIEW_USERS.student.id,
    uploaded_by_name: "Maria Reyes",
    feedback_count: 2,
    created_at: "2026-10-28T09:15:00Z",
  },
  {
    id: "mv-2",
    group_id: "11111111-1111-1111-1111-111111111111",
    term: "thesis_1",
    version_number: 2,
    chapter_scope: "Chapter 2 — Review of Related Literature",
    file_name: "Group1_Chapter2_RRL_v2.docx",
    storage_path: "11111111-1111-1111-1111-111111111111/thesis_1/v2_rrl.docx",
    mime_type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    file_size_bytes: 1120400,
    submission_notes: "Regrouped related studies into thematic synthesis subsections.",
    status: "revision_required",
    uploaded_by: "00000000-0000-0000-0000-000000000012",
    uploaded_by_name: "Althea Lim",
    feedback_count: 1,
    created_at: "2026-10-16T14:20:00Z",
  },
  {
    id: "mv-1",
    group_id: "11111111-1111-1111-1111-111111111111",
    term: "thesis_1",
    version_number: 1,
    chapter_scope: "Chapter 1 — Introduction & SOP",
    file_name: "Group1_Chapter1_v1.pdf",
    storage_path: "11111111-1111-1111-1111-111111111111/thesis_1/v1_ch1.pdf",
    mime_type: "application/pdf",
    file_size_bytes: 842100,
    submission_notes: "Initial Chapter 1 proposal draft.",
    status: "approved",
    uploaded_by: PREVIEW_USERS.student.id,
    uploaded_by_name: "Maria Reyes",
    feedback_count: 1,
    created_at: "2026-09-24T10:05:00Z",
  },
];

export const PREVIEW_FEEDBACK: Record<string, AdviserFeedback[]> = {
  "mv-3": [
    {
      id: "fb-1",
      manuscript_version_id: "mv-3",
      group_id: "11111111-1111-1111-1111-111111111111",
      adviser_id: PREVIEW_USERS.adviser.id,
      adviser_name: "Dr. Elena Santos",
      chapter: "Chapter 1",
      section_type: "Statement of the Problem",
      decision: "minor_revision",
      comments:
        "Sub-problem #3 is strong. Please tighten sub-problem #2 so the baseline comparison metric (latency in ms or recall@k) is stated explicitly.",
      is_resolved: false,
      created_at: "2026-10-28T13:40:00Z",
      updated_at: "2026-10-28T13:40:00Z",
    },
    {
      id: "fb-2",
      manuscript_version_id: "mv-3",
      group_id: "11111111-1111-1111-1111-111111111111",
      adviser_id: PREVIEW_USERS.adviser.id,
      adviser_name: "Dr. Elena Santos",
      chapter: "Chapter 3",
      section_type: "Methodology",
      decision: "comment",
      comments:
        "Architecture diagram is much clearer now. Add hardware specs of the evaluation environment before defense endorsement.",
      is_resolved: false,
      created_at: "2026-10-28T13:45:00Z",
      updated_at: "2026-10-28T13:45:00Z",
    },
  ],
  "mv-2": [
    {
      id: "fb-3",
      manuscript_version_id: "mv-2",
      group_id: "11111111-1111-1111-1111-111111111111",
      adviser_id: PREVIEW_USERS.adviser.id,
      adviser_name: "Dr. Elena Santos",
      chapter: "Chapter 2",
      section_type: "RRL",
      decision: "minor_revision",
      comments:
        "Good thematic grouping. Replace 3 references older than 2020 with recent IEEE/ACM publications.",
      is_resolved: true,
      resolved_at: "2026-10-25T10:00:00Z",
      created_at: "2026-10-18T11:00:00Z",
      updated_at: "2026-10-25T10:00:00Z",
    },
  ],
  "mv-1": [
    {
      id: "fb-4",
      manuscript_version_id: "mv-1",
      group_id: "11111111-1111-1111-1111-111111111111",
      adviser_id: PREVIEW_USERS.adviser.id,
      adviser_name: "Dr. Elena Santos",
      chapter: "Chapter 1",
      section_type: "Background of the Study",
      decision: "approved",
      comments: "Clear research gap and well-motivated problem statement. Proceed to Chapter 2.",
      is_resolved: true,
      resolved_at: "2026-09-27T09:00:00Z",
      created_at: "2026-09-26T15:30:00Z",
      updated_at: "2026-09-27T09:00:00Z",
    },
  ],
};

export const PREVIEW_ACFS: AcfRecord[] = [
  {
    id: "acf-4",
    group_id: "11111111-1111-1111-1111-111111111111",
    term: "thesis_1",
    consultation_number: 4,
    consultation_date: "2026-10-24",
    topic_summary: "Chapter 3 Methodology & benchmark testbed walkthrough",
    file_name: "ACF_04_Signed_Oct24.pdf",
    storage_path: "11111111-1111-1111-1111-111111111111/thesis_1/acf_4.pdf",
    mime_type: "application/pdf",
    file_size_bytes: 614200,
    uploaded_by: PREVIEW_USERS.student.id,
    uploaded_by_name: "Maria Reyes",
    verification_status: "pending",
    created_at: "2026-10-24T16:10:00Z",
    updated_at: "2026-10-24T16:10:00Z",
  },
  {
    id: "acf-3",
    group_id: "11111111-1111-1111-1111-111111111111",
    term: "thesis_1",
    consultation_number: 3,
    consultation_date: "2026-10-14",
    topic_summary: "Chapter 2 RRL synthesis matrix & citation audit",
    file_name: "ACF_03_Signed_Oct14.jpg",
    storage_path: "11111111-1111-1111-1111-111111111111/thesis_1/acf_3.jpg",
    mime_type: "image/jpeg",
    file_size_bytes: 892000,
    uploaded_by: "00000000-0000-0000-0000-000000000012",
    uploaded_by_name: "Althea Lim",
    verification_status: "rejected",
    verified_by: PREVIEW_USERS.adviser.id,
    verified_by_name: "Dr. Elena Santos",
    verified_at: "2026-10-15T11:20:00Z",
    verification_remarks: "Bottom signature section was cropped out. Please re-scan full page.",
    created_at: "2026-10-14T17:00:00Z",
    updated_at: "2026-10-15T11:20:00Z",
  },
  {
    id: "acf-2",
    group_id: "11111111-1111-1111-1111-111111111111",
    term: "thesis_1",
    consultation_number: 2,
    consultation_date: "2026-10-03",
    topic_summary: "Refining Statement of the Problem & Scope Boundaries",
    file_name: "ACF_02_Signed_Oct03.pdf",
    storage_path: "11111111-1111-1111-1111-111111111111/thesis_1/acf_2.pdf",
    mime_type: "application/pdf",
    file_size_bytes: 540120,
    uploaded_by: PREVIEW_USERS.student.id,
    uploaded_by_name: "Maria Reyes",
    verification_status: "verified",
    verified_by: PREVIEW_USERS.adviser.id,
    verified_by_name: "Dr. Elena Santos",
    verified_at: "2026-10-04T09:15:00Z",
    verification_remarks: "Verified complete attendance and adviser signature.",
    created_at: "2026-10-03T15:00:00Z",
    updated_at: "2026-10-04T09:15:00Z",
  },
  {
    id: "acf-1",
    group_id: "11111111-1111-1111-1111-111111111111",
    term: "thesis_1",
    consultation_number: 1,
    consultation_date: "2026-09-19",
    topic_summary: "Initial Topic Pitch & Thesis 1 Roadmap Approval",
    file_name: "ACF_01_Signed_Sep19.pdf",
    storage_path: "11111111-1111-1111-1111-111111111111/thesis_1/acf_1.pdf",
    mime_type: "application/pdf",
    file_size_bytes: 498300,
    uploaded_by: PREVIEW_USERS.student.id,
    uploaded_by_name: "Maria Reyes",
    verification_status: "verified",
    verified_by: PREVIEW_USERS.adviser.id,
    verified_by_name: "Dr. Elena Santos",
    verified_at: "2026-09-20T10:30:00Z",
    verification_remarks: "Confirmed consultation log and approved Gantt baseline.",
    created_at: "2026-09-19T14:40:00Z",
    updated_at: "2026-09-20T10:30:00Z",
  },
];

export const PREVIEW_OBSERVATIONS: AdviseeObservation[] = [
  {
    id: "obs-2",
    group_id: "11111111-1111-1111-1111-111111111111",
    adviser_id: PREVIEW_USERS.adviser.id,
    adviser_name: "Dr. Elena Santos",
    term: "thesis_1",
    week_number: 6,
    observation_date: "2026-10-24",
    attendance_status: "present",
    progress_rating: 4,
    notes: "All 3 members presented updated ERD and RRL synthesis cleanly. On track for Proposal Defense.",
    action_items: "Re-upload full-page scan for ACF #3 and finalize benchmark baseline metrics.",
    created_at: "2026-10-24T15:00:00Z",
    updated_at: "2026-10-24T15:00:00Z",
  },
  {
    id: "obs-1",
    group_id: "11111111-1111-1111-1111-111111111111",
    adviser_id: PREVIEW_USERS.adviser.id,
    adviser_name: "Dr. Elena Santos",
    term: "thesis_1",
    week_number: 4,
    observation_date: "2026-10-10",
    attendance_status: "present",
    progress_rating: 4,
    notes: "Solid progress on Chapter 1 revisions. Need tighter framing on experimental evaluation.",
    action_items: "Prepare comparative literature matrix before next consultation.",
    created_at: "2026-10-10T15:00:00Z",
    updated_at: "2026-10-10T15:00:00Z",
  },
];

export function getPreviewAnalytics(program: ProgramType = "BSCS"): GroupAnalytics {
  const group = getPreviewGroup(program);
  return {
    group_id: group.id,
    group_code: group.group_code,
    title: group.title,
    program,
    current_term: group.current_term,
    term_status: group.term_status,
    milestones: {
      total: PREVIEW_MILESTONES.length,
      not_started: 4,
      in_progress: 2,
      completed: 0,
      delayed: 0,
      average_progress_percent: 28.3,
    },
    weekly_tasks: {
      total: PREVIEW_TASKS.length,
      todo: 3,
      in_progress: 2,
      for_review: 1,
      done: 2,
      completion_rate_percent: 25.0,
    },
    acfs: {
      total_uploaded: PREVIEW_ACFS.length,
      verified: 2,
      pending: 1,
      rejected: 1,
      verification_rate_percent: 50.0,
    },
    manuscript_versions_count: PREVIEW_MANUSCRIPTS.length,
    observations_count: PREVIEW_OBSERVATIONS.length,
  };
}

export function runPreviewEvaluation(payload: {
  group_id: string;
  manuscript_version_id?: string | null;
  program: ProgramType;
  chapter: string;
  section_type: string;
  excerpt_text: string;
}): EvaluationAnalyzeResponse {
  const wordCount = payload.excerpt_text
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;

  const catalog: Record<
    string,
    Array<{ id: string; scope: string; criterion: string; desc: string; weight: number }>
  > = {
    "Chapter 1|Statement of the Problem": [
      {
        id: "std-101",
        scope: "ALL",
        criterion: "Specific & Measurable Sub-Problems",
        desc: "Presents one overarching general objective followed by 3–5 specific, measurable, and answerable research questions.",
        weight: 2.0,
      },
      {
        id: "std-102",
        scope: payload.program,
        criterion:
          payload.program === "BSCS"
            ? "Algorithmic or Theoretical Contribution"
            : "Operational Stakeholder Pain Points",
        desc:
          payload.program === "BSCS"
            ? "Articulates a clear computing research problem involving algorithmic design, formal modeling, or empirical evaluation."
            : "Identifies concrete organizational workflow bottlenecks for a target beneficiary and links them to the IT solution.",
        weight: 2.0,
      },
      {
        id: "std-103",
        scope: "ALL",
        criterion: "Objective-to-Metric Traceability",
        desc: "Each stated sub-problem maps cleanly to a verifiable quantitative or qualitative evaluation metric in Chapter 3.",
        weight: 1.5,
      },
    ],
    "Chapter 2|RRL": [
      {
        id: "std-201",
        scope: "ALL",
        criterion: "Thematic Synthesis Over Listing",
        desc: "Synthesizes literature by theme, method, or finding rather than listing isolated article summaries.",
        weight: 2.0,
      },
      {
        id: "std-202",
        scope: "ALL",
        criterion: "Citation Currency & Scholarly Sources",
        desc: "Relies predominantly on peer-reviewed journals and conference proceedings published within the last 5 years (APA 7th).",
        weight: 1.5,
      },
    ],
    "Chapter 3|Methodology": [
      {
        id: "std-301",
        scope: payload.program,
        criterion:
          payload.program === "BSCS"
            ? "Reproducible Experimental Design & Evaluation Metrics"
            : "Architecture, Development Lifecycle & ISO 25010 Testing",
        desc:
          payload.program === "BSCS"
            ? "Defines datasets, baseline comparisons, testbed specs, and quantitative evaluation metrics sufficient for replication."
            : "Documents system architecture, database schema, implementation workflow, and ISO 25010 software quality evaluation plan.",
        weight: 2.5,
      },
      {
        id: "std-302",
        scope: "ALL",
        criterion: "Data Integrity & Validation Protocol",
        desc: "Specifies data collection safeguards, sampling or split criteria, and threat-to-validity controls.",
        weight: 1.5,
      },
    ],
  };

  const key = `${payload.chapter}|${payload.section_type}`;
  const matched = catalog[key] ?? [
    {
      id: "std-901",
      scope: "ALL",
      criterion: "Academic Clarity & Structural Alignment",
      desc: `Ensures ${payload.chapter} — ${payload.section_type} follows institutional CCS formatting and objective alignment.`,
      weight: 1.5,
    },
    {
      id: "std-902",
      scope: payload.program,
      criterion: "Program-Specific Technical Rigor",
      desc: `Verifies that ${payload.program} technical claims are backed by verifiable evidence and traceable artifacts.`,
      weight: 2.0,
    },
  ];

  const strengths: string[] = [];
  const missing_elements: string[] = [];
  const alignment_notes: string[] = [];

  const findings = matched.map((std, idx) => {
    const passes = wordCount >= 35 && idx % 2 === 0;
    if (passes) {
      strengths.push(
        `${std.criterion}: Excerpt (${wordCount} words) structurally addresses this ${std.scope} requirement.`
      );
      alignment_notes.push(
        `Aligned with ${payload.chapter} / ${payload.section_type} (${std.criterion}, wt ${std.weight.toFixed(1)}).`
      );
    } else {
      missing_elements.push(
        `${std.criterion}: Strengthen explicit coverage of — ${std.desc}`
      );
      alignment_notes.push(
        `Needs manual verification against '${std.criterion}' before adviser endorsement.`
      );
    }
    return {
      standard_id: std.id,
      program_scope: std.scope,
      chapter: payload.chapter,
      section_type: payload.section_type,
      criterion: std.criterion,
      standard_description: std.desc,
      rubric_weight: std.weight,
      is_mandatory: true,
      status: (passes ? "mock_pass" : "mock_needs_review") as
        | "mock_pass"
        | "mock_needs_review",
      feedback: passes
        ? `Excerpt (${wordCount} words) structurally satisfies '${std.criterion}'.`
        : `Flagged '${std.criterion}' for revision against the rubric: ${std.desc}`,
      suggested_action: passes
        ? "Maintain concise academic tone and ensure citations remain aligned with Chapter 2."
        : `Explicitly strengthen '${std.criterion}' in your ${payload.section_type} draft before submitting for adviser endorsement.`,
    };
  });

  const retrieved_standards_used = matched.map((std) => ({
    standard_id: std.id,
    program_scope: std.scope,
    chapter: payload.chapter,
    section_type: payload.section_type,
    criterion: std.criterion,
    description: std.desc,
    rubric_weight: std.weight,
    is_mandatory: true,
  }));

  return {
    model: "qwen-2.5-mock",
    is_mock: true,
    retrieval_mode: "deterministic_sql",
    group_id: payload.group_id,
    manuscript_version_id: payload.manuscript_version_id ?? null,
    program: payload.program,
    chapter: payload.chapter,
    section_type: payload.section_type,
    excerpt_word_count: wordCount,
    matched_standards_count: matched.length,
    strengths,
    missing_elements,
    alignment_notes,
    retrieved_standards_used,
    findings,
    summary: `Evaluated ${matched.length} active rubric criteria for ${payload.program} · ${payload.chapter} (${payload.section_type}).`,
    analyzed_at: new Date().toISOString(),
  };
}
