-- ============================================================================
-- GABAY: Thesis & Capstone Lifecycle and Collaboration System
-- Target: Supabase PostgreSQL + Supabase Storage
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================================
-- 1. ENUM TYPES
-- ============================================================================

CREATE TYPE public.program_type AS ENUM ('BSCS', 'BSIT');

CREATE TYPE public.curriculum_term AS ENUM (
    -- BSCS Track (3 terms)
    'methods_of_research',
    'thesis_1',
    'thesis_2',
    -- BSIT Track (2 terms)
    'capstone_1',
    'capstone_2'
);

CREATE TYPE public.term_status_type AS ENUM (
    'in_progress',
    'under_review',
    'endorsed_for_defense',
    'defense_cleared',
    'archived'
);

CREATE TYPE public.fsm_transition_action AS ENUM (
    'submit_for_review',
    'endorse_for_defense',
    'revoke_endorsement',
    'verify_defense_clearance',
    'advance_term',
    'archive_project',
    'rollback'
);

CREATE TYPE public.milestone_status AS ENUM (
    'not_started',
    'in_progress',
    'completed',
    'delayed'
);

CREATE TYPE public.task_status AS ENUM (
    'todo',
    'in_progress',
    'for_review',
    'done'
);

CREATE TYPE public.manuscript_status AS ENUM (
    'submitted',
    'under_review',
    'revision_required',
    'approved'
);

CREATE TYPE public.feedback_decision AS ENUM (
    'comment',
    'minor_revision',
    'major_revision',
    'approved'
);

CREATE TYPE public.acf_verification_status AS ENUM (
    'pending',
    'verified',
    'rejected'
);

-- ============================================================================
-- 2. UTILITY TRIGGER FUNCTIONS
-- ============================================================================

CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.prevent_fsm_transition_mutation()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    RAISE EXCEPTION 'fsm_transitions is an append-only audit log and cannot be modified or deleted.';
END;
$$;

-- ============================================================================
-- 3. ACCOUNTS & PROFILES
-- ============================================================================

CREATE TABLE public.roles (
    id SMALLSERIAL PRIMARY KEY,
    name TEXT NOT NULL UNIQUE CHECK (name IN ('student', 'adviser', 'coordinator')),
    description TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO public.roles (name, description) VALUES
    ('student', 'BSCS/BSIT student assigned to a thesis or capstone group'),
    ('adviser', 'Faculty adviser reviewing drafts, verifying ACFs, logging observations, and endorsing groups'),
    ('coordinator', 'Program coordinator managing accounts, group assignments, FSM term progression, rollbacks, and archiving')
ON CONFLICT (name) DO NOTHING;

CREATE TABLE public.users (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    role_id SMALLINT NOT NULL REFERENCES public.roles(id) ON DELETE RESTRICT,
    email TEXT NOT NULL UNIQUE,
    full_name TEXT NOT NULL,
    institutional_id TEXT UNIQUE, -- Student number or faculty employee ID
    program public.program_type,  -- Required for students; optional for advisers/coordinators
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_users_role_id ON public.users(role_id);
CREATE INDEX idx_users_program ON public.users(program);

CREATE TRIGGER trg_users_updated_at
    BEFORE UPDATE ON public.users
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.groups (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    group_code TEXT NOT NULL UNIQUE, -- e.g. 'BSCS-2026-01'
    title TEXT NOT NULL,
    abstract TEXT,
    program public.program_type NOT NULL,
    academic_year TEXT NOT NULL,     -- e.g. '2026-2027'
    current_term public.curriculum_term NOT NULL,
    term_status public.term_status_type NOT NULL DEFAULT 'in_progress',
    adviser_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
    coordinator_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
    endorsed_at TIMESTAMPTZ,
    endorsed_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
    archived_at TIMESTAMPTZ,
    archived_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    -- Enforce program-specific curriculum tracks at the database level
    CONSTRAINT chk_groups_program_term_alignment CHECK (
        (program = 'BSCS' AND current_term IN ('methods_of_research', 'thesis_1', 'thesis_2'))
        OR
        (program = 'BSIT' AND current_term IN ('capstone_1', 'capstone_2'))
    ),
    -- Only final-term groups may be archived
    CONSTRAINT chk_groups_archive_final_term CHECK (
        term_status <> 'archived'
        OR (program = 'BSCS' AND current_term = 'thesis_2')
        OR (program = 'BSIT' AND current_term = 'capstone_2')
    )
);

CREATE INDEX idx_groups_program_term ON public.groups(program, current_term, term_status);
CREATE INDEX idx_groups_adviser_id ON public.groups(adviser_id);
CREATE INDEX idx_groups_coordinator_id ON public.groups(coordinator_id);

CREATE TRIGGER trg_groups_updated_at
    BEFORE UPDATE ON public.groups
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.group_members (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    group_id UUID NOT NULL REFERENCES public.groups(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    is_leader BOOLEAN NOT NULL DEFAULT FALSE,
    joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT uq_group_members_group_student UNIQUE (group_id, student_id)
);

CREATE INDEX idx_group_members_student_id ON public.group_members(student_id);
CREATE INDEX idx_group_members_group_id ON public.group_members(group_id);

-- ============================================================================
-- 4. WORKFLOW LOGS & WORKSPACE TOOLS (METHODOLOGY-INDEPENDENT)
-- ============================================================================

CREATE TABLE public.fsm_transitions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    group_id UUID NOT NULL REFERENCES public.groups(id) ON DELETE CASCADE,
    from_term public.curriculum_term NOT NULL,
    to_term public.curriculum_term NOT NULL,
    from_status public.term_status_type NOT NULL,
    to_status public.term_status_type NOT NULL,
    action public.fsm_transition_action NOT NULL,
    performed_by UUID NOT NULL REFERENCES public.users(id) ON DELETE RESTRICT,
    actor_role TEXT NOT NULL CHECK (actor_role IN ('student', 'adviser', 'coordinator')),
    post_defense_cleared BOOLEAN NOT NULL DEFAULT FALSE,
    remarks TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    -- Enforce role boundaries on FSM audit records
    CONSTRAINT chk_fsm_actor_action CHECK (
        (actor_role = 'student' AND action = 'submit_for_review' AND from_term = to_term)
        OR
        (actor_role = 'adviser' AND action IN ('endorse_for_defense', 'revoke_endorsement') AND from_term = to_term)
        OR
        (actor_role = 'coordinator' AND action IN ('verify_defense_clearance', 'advance_term', 'archive_project', 'rollback'))
    ),
    -- Advancing term or archiving requires post-defense clearance
    CONSTRAINT chk_fsm_post_defense_required CHECK (
        action NOT IN ('advance_term', 'archive_project')
        OR post_defense_cleared = TRUE
    ),
    -- Coordinator rollbacks require a written reason
    CONSTRAINT chk_fsm_rollback_reason_required CHECK (
        action <> 'rollback'
        OR (remarks IS NOT NULL AND LENGTH(TRIM(remarks)) >= 5)
    )
);

CREATE INDEX idx_fsm_transitions_group_id ON public.fsm_transitions(group_id, created_at DESC);

-- Strictly append-only audit log enforcement
CREATE TRIGGER trg_fsm_transitions_append_only
    BEFORE UPDATE OR DELETE ON public.fsm_transitions
    FOR EACH ROW EXECUTE FUNCTION public.prevent_fsm_transition_mutation();

CREATE TABLE public.gantt_milestones (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    group_id UUID NOT NULL REFERENCES public.groups(id) ON DELETE CASCADE,
    term public.curriculum_term NOT NULL,
    title TEXT NOT NULL,
    description TEXT,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    status public.milestone_status NOT NULL DEFAULT 'not_started',
    progress_percent SMALLINT NOT NULL DEFAULT 0 CHECK (progress_percent BETWEEN 0 AND 100),
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT chk_gantt_dates CHECK (end_date >= start_date)
);

CREATE INDEX idx_gantt_milestones_group_term ON public.gantt_milestones(group_id, term, sort_order);

CREATE TRIGGER trg_gantt_milestones_updated_at
    BEFORE UPDATE ON public.gantt_milestones
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.weekly_tasks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    group_id UUID NOT NULL REFERENCES public.groups(id) ON DELETE CASCADE,
    milestone_id UUID REFERENCES public.gantt_milestones(id) ON DELETE SET NULL,
    term public.curriculum_term NOT NULL,
    week_number SMALLINT NOT NULL CHECK (week_number >= 1),
    week_start_date DATE,
    title TEXT NOT NULL,
    description TEXT,
    assigned_to UUID REFERENCES public.users(id) ON DELETE SET NULL,
    status public.task_status NOT NULL DEFAULT 'todo',
    due_date DATE,
    completed_at TIMESTAMPTZ,
    created_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_weekly_tasks_group_term_week ON public.weekly_tasks(group_id, term, week_number);
CREATE INDEX idx_weekly_tasks_assigned_to ON public.weekly_tasks(assigned_to);
CREATE INDEX idx_weekly_tasks_milestone_id ON public.weekly_tasks(milestone_id);

CREATE TRIGGER trg_weekly_tasks_updated_at
    BEFORE UPDATE ON public.weekly_tasks
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.advisee_observations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    group_id UUID NOT NULL REFERENCES public.groups(id) ON DELETE CASCADE,
    adviser_id UUID NOT NULL REFERENCES public.users(id) ON DELETE RESTRICT,
    term public.curriculum_term NOT NULL,
    week_number SMALLINT NOT NULL CHECK (week_number >= 1),
    observation_date DATE NOT NULL DEFAULT CURRENT_DATE,
    attendance_status TEXT NOT NULL DEFAULT 'present' CHECK (attendance_status IN ('present', 'partial', 'absent')),
    progress_rating SMALLINT CHECK (progress_rating BETWEEN 1 AND 5),
    notes TEXT NOT NULL,
    action_items TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_advisee_observations_group_term ON public.advisee_observations(group_id, term, week_number DESC);
CREATE INDEX idx_advisee_observations_adviser ON public.advisee_observations(adviser_id);

CREATE TRIGGER trg_advisee_observations_updated_at
    BEFORE UPDATE ON public.advisee_observations
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ============================================================================
-- 5. MANUSCRIPTS, ADVISER FEEDBACK & CONSULTATION FORMS (ACFs)
-- ============================================================================

CREATE TABLE public.manuscript_versions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    group_id UUID NOT NULL REFERENCES public.groups(id) ON DELETE CASCADE,
    term public.curriculum_term NOT NULL,
    version_number INTEGER NOT NULL CHECK (version_number >= 1),
    chapter_scope TEXT NOT NULL, -- e.g. 'Chapter 1', 'Chapters 1-3', 'Full Manuscript'
    file_name TEXT NOT NULL,
    storage_path TEXT NOT NULL UNIQUE, -- Convention: '<group_id>/<term>/v<n>_<filename>'
    mime_type TEXT NOT NULL,
    file_size_bytes BIGINT NOT NULL CHECK (file_size_bytes > 0),
    checksum_sha256 TEXT,
    extracted_text TEXT,               -- Extracted plain text via python-docx / PyMuPDF (fitz)
    submission_notes TEXT,
    status public.manuscript_status NOT NULL DEFAULT 'submitted',
    uploaded_by UUID NOT NULL REFERENCES public.users(id) ON DELETE RESTRICT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT uq_manuscript_group_term_version UNIQUE (group_id, term, version_number)
);

CREATE INDEX idx_manuscript_versions_group_term ON public.manuscript_versions(group_id, term, version_number DESC);

CREATE TABLE public.adviser_feedback (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    manuscript_version_id UUID NOT NULL REFERENCES public.manuscript_versions(id) ON DELETE CASCADE,
    group_id UUID NOT NULL REFERENCES public.groups(id) ON DELETE CASCADE,
    adviser_id UUID NOT NULL REFERENCES public.users(id) ON DELETE RESTRICT,
    chapter TEXT,
    section_type TEXT,
    decision public.feedback_decision NOT NULL DEFAULT 'comment',
    comments TEXT NOT NULL,
    is_resolved BOOLEAN NOT NULL DEFAULT FALSE,
    resolved_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_adviser_feedback_version ON public.adviser_feedback(manuscript_version_id, created_at DESC);
CREATE INDEX idx_adviser_feedback_group ON public.adviser_feedback(group_id);

CREATE TRIGGER trg_adviser_feedback_updated_at
    BEFORE UPDATE ON public.adviser_feedback
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.acfs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    group_id UUID NOT NULL REFERENCES public.groups(id) ON DELETE CASCADE,
    term public.curriculum_term NOT NULL,
    consultation_number INTEGER NOT NULL CHECK (consultation_number >= 1),
    consultation_date DATE NOT NULL,
    topic_summary TEXT NOT NULL,
    file_name TEXT NOT NULL,
    storage_path TEXT NOT NULL UNIQUE, -- Convention: '<group_id>/<term>/acf_<n>_<filename>'
    mime_type TEXT NOT NULL,
    file_size_bytes BIGINT NOT NULL CHECK (file_size_bytes > 0),
    uploaded_by UUID NOT NULL REFERENCES public.users(id) ON DELETE RESTRICT,
    verification_status public.acf_verification_status NOT NULL DEFAULT 'pending',
    verified_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
    verified_at TIMESTAMPTZ,
    verification_remarks TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT uq_acfs_group_term_num UNIQUE (group_id, term, consultation_number),
    CONSTRAINT chk_acfs_verification_integrity CHECK (
        (verification_status = 'pending' AND verified_by IS NULL AND verified_at IS NULL)
        OR
        (verification_status IN ('verified', 'rejected') AND verified_by IS NOT NULL AND verified_at IS NOT NULL)
    )
);

CREATE INDEX idx_acfs_group_term ON public.acfs(group_id, term, consultation_number DESC);
CREATE INDEX idx_acfs_verification_status ON public.acfs(verification_status);

CREATE TRIGGER trg_acfs_updated_at
    BEFORE UPDATE ON public.acfs
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ============================================================================
-- 6. RESEARCH STANDARDS (DETERMINISTIC SQL RETRIEVAL — NO VECTORS/EMBEDDINGS)
-- ============================================================================

CREATE TABLE public.research_standards (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    program TEXT NOT NULL DEFAULT 'ALL' CHECK (program IN ('BSCS', 'BSIT', 'ALL')),
    term public.curriculum_term, -- NULL applies across all terms in the program
    chapter TEXT NOT NULL,       -- e.g. 'Chapter 1', 'Chapter 2', 'Chapter 3'
    section_type TEXT NOT NULL,  -- e.g. 'Statement of the Problem', 'RRL', 'Methodology'
    criterion TEXT NOT NULL,     -- Deterministic rubric criterion title/rule
    description TEXT NOT NULL,   -- Detailed compliance standard for SQL retrieval / Qwen prompt
    rubric_weight NUMERIC(5,2) NOT NULL DEFAULT 1.00 CHECK (rubric_weight >= 0),
    is_mandatory BOOLEAN NOT NULL DEFAULT TRUE,
    sort_order INTEGER NOT NULL DEFAULT 0,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_research_standards_lookup
    ON public.research_standards(chapter, section_type, program, is_active, sort_order);

CREATE TRIGGER trg_research_standards_updated_at
    BEFORE UPDATE ON public.research_standards
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ============================================================================
-- 7. RLS HELPER FUNCTIONS (SECURITY DEFINER TO AVOID POLICY RECURSION)
-- ============================================================================

CREATE OR REPLACE FUNCTION public.get_current_user_role()
RETURNS TEXT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT r.name
    FROM public.users u
    JOIN public.roles r ON r.id = u.role_id
    WHERE u.id = auth.uid() AND u.is_active = TRUE
    LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.is_coordinator()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT COALESCE(public.get_current_user_role() = 'coordinator', FALSE);
$$;

CREATE OR REPLACE FUNCTION public.is_group_member(p_group_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT EXISTS (
        SELECT 1
        FROM public.group_members gm
        WHERE gm.group_id = p_group_id
          AND gm.student_id = auth.uid()
    );
$$;

CREATE OR REPLACE FUNCTION public.is_group_adviser(p_group_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT EXISTS (
        SELECT 1
        FROM public.groups g
        WHERE g.id = p_group_id
          AND g.adviser_id = auth.uid()
    );
$$;

CREATE OR REPLACE FUNCTION public.can_access_group(p_group_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT public.is_coordinator()
        OR public.is_group_adviser(p_group_id)
        OR public.is_group_member(p_group_id);
$$;

CREATE OR REPLACE FUNCTION public.try_cast_uuid(p_text TEXT)
RETURNS UUID
LANGUAGE plpgsql
IMMUTABLE
AS $$
BEGIN
    RETURN p_text::UUID;
EXCEPTION WHEN invalid_text_representation THEN
    RETURN NULL;
END;
$$;

-- ============================================================================
-- 8. ROW LEVEL SECURITY (RLS) POLICIES
-- ============================================================================

ALTER TABLE public.roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.group_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fsm_transitions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gantt_milestones ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.weekly_tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.advisee_observations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.manuscript_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.adviser_feedback ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.acfs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.research_standards ENABLE ROW LEVEL SECURITY;

CREATE POLICY roles_select_authenticated ON public.roles
    FOR SELECT TO authenticated USING (TRUE);

CREATE POLICY users_select_policy ON public.users
    FOR SELECT TO authenticated USING (
        id = auth.uid()
        OR public.is_coordinator()
        OR EXISTS (
            SELECT 1 FROM public.groups g
            LEFT JOIN public.group_members gm ON gm.group_id = g.id
            WHERE (g.adviser_id = auth.uid() AND gm.student_id = users.id)
               OR (gm.student_id = auth.uid() AND (g.adviser_id = users.id OR EXISTS (
                    SELECT 1 FROM public.group_members gm2
                    WHERE gm2.group_id = g.id AND gm2.student_id = users.id
               )))
        )
    );

CREATE POLICY users_manage_coordinator ON public.users
    FOR ALL TO authenticated
    USING (public.is_coordinator())
    WITH CHECK (public.is_coordinator());

CREATE POLICY groups_select_policy ON public.groups
    FOR SELECT TO authenticated USING (
        public.can_access_group(id) OR term_status = 'archived'
    );

CREATE POLICY groups_manage_coordinator ON public.groups
    FOR ALL TO authenticated
    USING (public.is_coordinator())
    WITH CHECK (public.is_coordinator());

CREATE POLICY groups_endorse_adviser ON public.groups
    FOR UPDATE TO authenticated
    USING (public.is_group_adviser(id))
    WITH CHECK (public.is_group_adviser(id));

CREATE POLICY group_members_select_policy ON public.group_members
    FOR SELECT TO authenticated USING (public.can_access_group(group_id));

CREATE POLICY group_members_manage_coordinator ON public.group_members
    FOR ALL TO authenticated
    USING (public.is_coordinator())
    WITH CHECK (public.is_coordinator());

CREATE POLICY fsm_transitions_select_policy ON public.fsm_transitions
    FOR SELECT TO authenticated USING (public.can_access_group(group_id));

CREATE POLICY fsm_transitions_insert_policy ON public.fsm_transitions
    FOR INSERT TO authenticated WITH CHECK (
        (public.is_coordinator() AND actor_role = 'coordinator')
        OR (public.is_group_adviser(group_id) AND actor_role = 'adviser')
        OR (public.is_group_member(group_id) AND actor_role = 'student' AND action = 'submit_for_review')
    );

CREATE POLICY gantt_milestones_select_policy ON public.gantt_milestones
    FOR SELECT TO authenticated USING (public.can_access_group(group_id));

CREATE POLICY gantt_milestones_write_policy ON public.gantt_milestones
    FOR ALL TO authenticated
    USING (public.can_access_group(group_id))
    WITH CHECK (public.can_access_group(group_id));

CREATE POLICY weekly_tasks_select_policy ON public.weekly_tasks
    FOR SELECT TO authenticated USING (public.can_access_group(group_id));

CREATE POLICY weekly_tasks_write_policy ON public.weekly_tasks
    FOR ALL TO authenticated
    USING (public.can_access_group(group_id))
    WITH CHECK (public.can_access_group(group_id));

CREATE POLICY observations_select_policy ON public.advisee_observations
    FOR SELECT TO authenticated USING (public.can_access_group(group_id));

CREATE POLICY observations_write_policy ON public.advisee_observations
    FOR ALL TO authenticated
    USING (public.is_group_adviser(group_id) OR public.is_coordinator())
    WITH CHECK (public.is_group_adviser(group_id) OR public.is_coordinator());

CREATE POLICY manuscripts_select_policy ON public.manuscript_versions
    FOR SELECT TO authenticated USING (public.can_access_group(group_id));

CREATE POLICY manuscripts_insert_student ON public.manuscript_versions
    FOR INSERT TO authenticated WITH CHECK (
        (public.is_group_member(group_id) AND uploaded_by = auth.uid())
        OR public.is_coordinator()
    );

CREATE POLICY manuscripts_update_adviser_coord ON public.manuscript_versions
    FOR UPDATE TO authenticated
    USING (public.is_group_adviser(group_id) OR public.is_coordinator())
    WITH CHECK (public.is_group_adviser(group_id) OR public.is_coordinator());

CREATE POLICY feedback_select_policy ON public.adviser_feedback
    FOR SELECT TO authenticated USING (public.can_access_group(group_id));

CREATE POLICY feedback_write_adviser_coord ON public.adviser_feedback
    FOR ALL TO authenticated
    USING (public.is_group_adviser(group_id) OR public.is_coordinator())
    WITH CHECK (public.is_group_adviser(group_id) OR public.is_coordinator());

CREATE POLICY acfs_select_policy ON public.acfs
    FOR SELECT TO authenticated USING (public.can_access_group(group_id));

CREATE POLICY acfs_insert_student ON public.acfs
    FOR INSERT TO authenticated WITH CHECK (
        (public.is_group_member(group_id) AND uploaded_by = auth.uid() AND verification_status = 'pending')
        OR public.is_coordinator()
    );

CREATE POLICY acfs_update_verify_adviser_coord ON public.acfs
    FOR UPDATE TO authenticated
    USING (public.is_group_adviser(group_id) OR public.is_coordinator())
    WITH CHECK (public.is_group_adviser(group_id) OR public.is_coordinator());

CREATE POLICY standards_select_authenticated ON public.research_standards
    FOR SELECT TO authenticated USING (is_active = TRUE OR public.is_coordinator());

CREATE POLICY standards_manage_coordinator ON public.research_standards
    FOR ALL TO authenticated
    USING (public.is_coordinator())
    WITH CHECK (public.is_coordinator());

-- ============================================================================
-- 9. SUPABASE STORAGE BUCKETS & OBJECT POLICIES
-- Object path convention: '<group_id>/<term>/<filename>'
-- ============================================================================

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
    (
        'manuscripts',
        'manuscripts',
        FALSE,
        26214400, -- 25 MB
        ARRAY[
            'application/pdf',
            'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
            'application/msword'
        ]
    ),
    (
        'acfs',
        'acfs',
        FALSE,
        10485760, -- 10 MB
        ARRAY[
            'application/pdf',
            'image/jpeg',
            'image/png',
            'image/webp'
        ]
    )
ON CONFLICT (id) DO NOTHING;

CREATE POLICY storage_manuscripts_select ON storage.objects
    FOR SELECT TO authenticated
    USING (
        bucket_id = 'manuscripts'
        AND public.can_access_group(public.try_cast_uuid((storage.foldername(name))[1]))
    );

CREATE POLICY storage_manuscripts_insert ON storage.objects
    FOR INSERT TO authenticated
    WITH CHECK (
        bucket_id = 'manuscripts'
        AND (
            public.is_group_member(public.try_cast_uuid((storage.foldername(name))[1]))
            OR public.is_coordinator()
        )
    );

CREATE POLICY storage_manuscripts_delete_coordinator ON storage.objects
    FOR DELETE TO authenticated
    USING (
        bucket_id = 'manuscripts'
        AND public.is_coordinator()
    );

CREATE POLICY storage_acfs_select ON storage.objects
    FOR SELECT TO authenticated
    USING (
        bucket_id = 'acfs'
        AND public.can_access_group(public.try_cast_uuid((storage.foldername(name))[1]))
    );

CREATE POLICY storage_acfs_insert ON storage.objects
    FOR INSERT TO authenticated
    WITH CHECK (
        bucket_id = 'acfs'
        AND (
            public.is_group_member(public.try_cast_uuid((storage.foldername(name))[1]))
            OR public.is_coordinator()
        )
    );

CREATE POLICY storage_acfs_delete_coordinator ON storage.objects
    FOR DELETE TO authenticated
    USING (
        bucket_id = 'acfs'
        AND public.is_coordinator()
    );
