-- ============================================================================
-- GABAY End-to-End Local / Supabase Seed Script
-- Run AFTER supabase/schema.sql in Supabase SQL Editor.
--
-- Seeded Login Credentials (Password for default demo accounts: GabayPass123!)
--   1. Coordinator : coord.villanueva@gabay.edu.ph
--   2. Adviser     : dr.santos@gabay.edu.ph
--   3. BSCS Student: maria.reyes@gabay.edu.ph   (Group 1 · BSCS-2026-01 · Thesis 1)
--   4. BSCS Student: carlo.mendoza@gabay.edu.ph (Group 1 · BSCS-2026-01 · Thesis 1)
--   5. BSIT Student: kenji.tan@gabay.edu.ph     (Group 2 · BSIT-2026-01 · Capstone 1)
--   6. Admin/Coord : admin123@gabay.edu.ph      (Password: admin123)
-- ============================================================================

DO $$
DECLARE
    v_coord_id   UUID := '10000000-0000-0000-0000-000000000001';
    v_adviser_id UUID := '10000000-0000-0000-0000-000000000002';
    v_bscs_s1_id UUID := '10000000-0000-0000-0000-000000000003';
    v_bscs_s2_id UUID := '10000000-0000-0000-0000-000000000004';
    v_bsit_s1_id UUID := '10000000-0000-0000-0000-000000000005';
    v_admin_id   UUID := '10000000-0000-0000-0000-000000000006';

    v_bscs_grp_id UUID := '20000000-0000-0000-0000-000000000001';
    v_bsit_grp_id UUID := '20000000-0000-0000-0000-000000000002';

    v_ms_bscs_1  UUID := '30000000-0000-0000-0000-000000000001';
    v_ms_bscs_2  UUID := '30000000-0000-0000-0000-000000000002';
    v_ms_bsit_1  UUID := '30000000-0000-0000-0000-000000000003';

    v_mv_bscs_1  UUID := '40000000-0000-0000-0000-000000000001';
    v_mv_bsit_1  UUID := '40000000-0000-0000-0000-000000000002';

    v_role_student SMALLINT;
    v_role_adviser SMALLINT;
    v_role_coord   SMALLINT;
    v_pw_hash       TEXT := crypt('GabayPass123!', gen_salt('bf'));
    v_admin_pw_hash TEXT := crypt('admin123', gen_salt('bf'));
BEGIN
    SELECT id INTO v_role_student FROM public.roles WHERE name = 'student';
    SELECT id INTO v_role_adviser FROM public.roles WHERE name = 'adviser';
    SELECT id INTO v_role_coord   FROM public.roles WHERE name = 'coordinator';

    -- ------------------------------------------------------------------------
    -- 1. Provision Supabase Auth Users (auth.users + auth.identities)
    -- ------------------------------------------------------------------------
    INSERT INTO auth.users (
        id, instance_id, aud, role, email, encrypted_password,
        email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
        created_at, updated_at, confirmation_token, recovery_token,
        email_change_token_new, email_change
    )
    VALUES
        (
            v_coord_id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
            'coord.villanueva@gabay.edu.ph', v_pw_hash, NOW(),
            '{"provider":"email","providers":["email"]}'::jsonb,
            '{"full_name":"Prof. Marco Villanueva","role":"coordinator"}'::jsonb,
            NOW(), NOW(), '', '', '', ''
        ),
        (
            v_adviser_id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
            'dr.santos@gabay.edu.ph', v_pw_hash, NOW(),
            '{"provider":"email","providers":["email"]}'::jsonb,
            '{"full_name":"Dr. Elena Santos","role":"adviser"}'::jsonb,
            NOW(), NOW(), '', '', '', ''
        ),
        (
            v_bscs_s1_id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
            'maria.reyes@gabay.edu.ph', v_pw_hash, NOW(),
            '{"provider":"email","providers":["email"]}'::jsonb,
            '{"full_name":"Maria Reyes","role":"student"}'::jsonb,
            NOW(), NOW(), '', '', '', ''
        ),
        (
            v_bscs_s2_id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
            'carlo.mendoza@gabay.edu.ph', v_pw_hash, NOW(),
            '{"provider":"email","providers":["email"]}'::jsonb,
            '{"full_name":"Carlo Mendoza","role":"student"}'::jsonb,
            NOW(), NOW(), '', '', '', ''
        ),
        (
            v_bsit_s1_id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
            'kenji.tan@gabay.edu.ph', v_pw_hash, NOW(),
            '{"provider":"email","providers":["email"]}'::jsonb,
            '{"full_name":"Kenji Tan","role":"student"}'::jsonb,
            NOW(), NOW(), '', '', '', ''
        ),
        (
            v_admin_id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
            'admin123@gabay.edu.ph', v_admin_pw_hash, NOW(),
            '{"provider":"email","providers":["email"]}'::jsonb,
            '{"full_name":"Gabay Admin","role":"coordinator"}'::jsonb,
            NOW(), NOW(), '', '', '', ''
        )
    ON CONFLICT (id) DO NOTHING;

    INSERT INTO auth.identities (
        id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at
    )
    SELECT
        u.id, u.id, u.id::text,
        jsonb_build_object('sub', u.id::text, 'email', u.email),
        'email', NOW(), NOW(), NOW()
    FROM auth.users u
    WHERE u.id IN (v_coord_id, v_adviser_id, v_bscs_s1_id, v_bscs_s2_id, v_bsit_s1_id, v_admin_id)
    ON CONFLICT DO NOTHING;

    -- ------------------------------------------------------------------------
    -- 2. Public Profiles (1 Coordinator, 1 Adviser, 3 Students)
    -- ------------------------------------------------------------------------
    INSERT INTO public.users (id, role_id, email, full_name, institutional_id, program, is_active)
    VALUES
        (v_coord_id,   v_role_coord,   'coord.villanueva@gabay.edu.ph', 'Prof. Marco Villanueva', 'FAC-012',    NULL,   TRUE),
        (v_adviser_id, v_role_adviser, 'dr.santos@gabay.edu.ph',        'Dr. Elena Santos',       'FAC-104',    NULL,   TRUE),
        (v_bscs_s1_id, v_role_student, 'maria.reyes@gabay.edu.ph',      'Maria Reyes',            '2023-01042', 'BSCS', TRUE),
        (v_bscs_s2_id, v_role_student, 'carlo.mendoza@gabay.edu.ph',    'Carlo Mendoza',          '2023-01089', 'BSCS', TRUE),
        (v_bsit_s1_id, v_role_student, 'kenji.tan@gabay.edu.ph',        'Kenji Tan',              '2023-02018', 'BSIT', TRUE),
        (v_admin_id,   v_role_coord,   'admin123@gabay.edu.ph',         'Gabay Admin',            'ADMIN-123',  NULL,   TRUE)
    ON CONFLICT (id) DO NOTHING;

    -- ------------------------------------------------------------------------
    -- 3. Research Groups (1 BSCS Group + 1 BSIT Group) & Members
    -- ------------------------------------------------------------------------
    INSERT INTO public.groups (
        id, group_code, title, abstract, program, academic_year,
        current_term, term_status, adviser_id, coordinator_id,
        endorsed_at, endorsed_by
    )
    VALUES
        (
            v_bscs_grp_id,
            'BSCS-2026-01',
            'Adaptive Query Optimization for Hybrid Academic Repositories Using Rule-Based Indexing',
            'An empirical study evaluating deterministic relational indexing heuristics for academic manuscript retrieval without dense vector overhead.',
            'BSCS',
            '2026-2027',
            'thesis_1',
            'in_progress',
            v_adviser_id,
            v_coord_id,
            NULL,
            NULL
        ),
        (
            v_bsit_grp_id,
            'BSIT-2026-01',
            'BayanCare: Barangay Health Inventory & Immunization Tracking System',
            'A web-based inventory forecasting and vaccination registry tailored for municipal health units evaluated against ISO 25010.',
            'BSIT',
            '2026-2027',
            'capstone_1',
            'endorsed_for_defense',
            v_adviser_id,
            v_coord_id,
            NOW() - INTERVAL '2 days',
            v_adviser_id
        )
    ON CONFLICT (id) DO NOTHING;

    INSERT INTO public.group_members (group_id, student_id, is_leader)
    VALUES
        (v_bscs_grp_id, v_bscs_s1_id, TRUE),
        (v_bscs_grp_id, v_bscs_s2_id, FALSE),
        (v_bsit_grp_id, v_bsit_s1_id, TRUE)
    ON CONFLICT (group_id, student_id) DO NOTHING;

    -- ------------------------------------------------------------------------
    -- 4. Gantt Milestones & Weekly Tasks (Methodology-Independent)
    -- ------------------------------------------------------------------------
    INSERT INTO public.gantt_milestones (
        id, group_id, term, title, description, start_date, end_date, status, progress_percent, sort_order, created_by
    )
    VALUES
        (v_ms_bscs_1, v_bscs_grp_id, 'thesis_1', 'Chapter 1-2 Manuscript & RRL Synthesis', 'Problem formulation and thematic literature synthesis.', '2026-08-25', '2026-11-15', 'in_progress', 80, 1, v_bscs_s1_id),
        (v_ms_bscs_2, v_bscs_grp_id, 'thesis_1', 'Methodology & Experimental Benchmark Setup', 'Dataset preparation and deterministic SQL benchmark scripts.', '2026-09-25', '2027-01-20', 'in_progress', 55, 2, v_bscs_s1_id),
        (v_ms_bsit_1, v_bsit_grp_id, 'capstone_1', 'Capstone 1 Proposal & ISO 25010 Test Plan', 'Stakeholder requirements, ERD, and proposal defense deck.', '2026-08-20', '2026-10-28', 'completed', 100, 1, v_bsit_s1_id)
    ON CONFLICT (id) DO NOTHING;

    INSERT INTO public.weekly_tasks (
        group_id, milestone_id, term, week_number, title, description, assigned_to, status, due_date, created_by
    )
    VALUES
        (v_bscs_grp_id, v_ms_bscs_1, 'thesis_1', 6, 'Refine Statement of the Problem sub-questions', 'Tie specific objectives to measurable retrieval latency metrics.', v_bscs_s1_id, 'todo', '2026-10-30', v_bscs_s1_id),
        (v_bscs_grp_id, v_ms_bscs_2, 'thesis_1', 6, 'Configure PostgreSQL benchmark harness', 'Benchmark deterministic SQL lookup on 50k records.', v_bscs_s2_id, 'in_progress', '2026-10-31', v_bscs_s1_id),
        (v_bscs_grp_id, v_ms_bscs_1, 'thesis_1', 6, 'Submit Chapters 1-3 Draft v1 for adviser review', 'Upload PDF draft and verify extracted text.', v_bscs_s1_id, 'for_review', '2026-10-28', v_bscs_s1_id),
        (v_bscs_grp_id, v_ms_bscs_1, 'thesis_1', 6, 'Upload signed ACF #1 scan', 'Signed consultation record after Week 5 session.', v_bscs_s1_id, 'done', '2026-10-24', v_bscs_s1_id),
        (v_bsit_grp_id, v_ms_bsit_1, 'capstone_1', 6, 'Finalize Capstone 1 proposal defense slides', 'Reviewed and approved by Dr. Santos.', v_bsit_s1_id, 'done', '2026-10-25', v_bsit_s1_id)
    ON CONFLICT DO NOTHING;

    -- ------------------------------------------------------------------------
    -- 5. Sample Manuscript Versions, Adviser Feedback, ACFs & Observations
    -- ------------------------------------------------------------------------
    INSERT INTO public.manuscript_versions (
        id, group_id, term, version_number, chapter_scope, file_name, storage_path,
        mime_type, file_size_bytes, extracted_text, submission_notes, status, uploaded_by
    )
    VALUES
        (
            v_mv_bscs_1, v_bscs_grp_id, 'thesis_1', 1, 'Chapters 1-3 (Proposal Draft)',
            'BSCS_Group1_Chapters1to3_v1.pdf',
            '20000000-0000-0000-0000-000000000001/thesis_1/v1_BSCS_Group1_Chapters1to3_v1.pdf',
            'application/pdf', 1248500,
            '1.2 Statement of the Problem. General Objective: Design and evaluate a deterministic relational indexing framework for academic repositories. Specific Objectives: (1) Formalize a chapter-and-section relational taxonomy; (2) Achieve sub-25ms SQL retrieval latency across 50,000 records; (3) Benchmark precision and memory overhead against baseline full-text indexing.',
            'Initial Thesis 1 proposal draft ready for formative standards check.',
            'under_review', v_bscs_s1_id
        ),
        (
            v_mv_bsit_1, v_bsit_grp_id, 'capstone_1', 1, 'Chapters 1-3 (Defense Copy)',
            'BayanCare_Capstone1_Defense_v1.pdf',
            '20000000-0000-0000-0000-000000000002/capstone_1/v1_BayanCare_Capstone1_Defense_v1.pdf',
            'application/pdf', 2140000,
            '1.2 Statement of the Problem. Barangay health units face recurring vaccine stockouts and manual immunization log delays. This capstone delivers a web-based inventory forecasting and immunization registry evaluated using ISO 25010 quality characteristics.',
            'Approved proposal copy for Capstone 1 defense.',
            'approved', v_bsit_s1_id
        )
    ON CONFLICT (id) DO NOTHING;

    INSERT INTO public.adviser_feedback (
        manuscript_version_id, group_id, adviser_id, chapter, section_type, decision, comments
    )
    VALUES
        (v_mv_bscs_1, v_bscs_grp_id, v_adviser_id, 'Chapter 1', 'Statement of the Problem', 'minor_revision', 'Clear algorithmic framing. Specify the exact baseline indexing engine in Specific Objective #3.'),
        (v_mv_bsit_1, v_bsit_grp_id, v_adviser_id, 'Chapter 3', 'Methodology', 'approved', 'ISO 25010 test plan and beneficiary validation protocol are complete. Endorsed for defense.')
    ON CONFLICT DO NOTHING;

    INSERT INTO public.acfs (
        group_id, term, consultation_number, consultation_date, topic_summary,
        file_name, storage_path, mime_type, file_size_bytes, uploaded_by,
        verification_status, verified_by, verified_at, verification_remarks
    )
    VALUES
        (
            v_bscs_grp_id, 'thesis_1', 1, '2026-10-18', 'Chapter 1 SOP & Chapter 2 RRL thematic alignment',
            'ACF_01_Signed.pdf', '20000000-0000-0000-0000-000000000001/thesis_1/acf_1_ACF_01_Signed.pdf',
            'application/pdf', 485000, v_bscs_s1_id,
            'verified', v_adviser_id, NOW() - INTERVAL '5 days', 'Verified complete attendance and signature.'
        ),
        (
            v_bscs_grp_id, 'thesis_1', 2, '2026-10-25', 'Chapter 3 experimental testbed walkthrough',
            'ACF_02_Signed.pdf', '20000000-0000-0000-0000-000000000001/thesis_1/acf_2_ACF_02_Signed.pdf',
            'application/pdf', 512000, v_bscs_s1_id,
            'pending', NULL, NULL, NULL
        ),
        (
            v_bsit_grp_id, 'capstone_1', 1, '2026-10-24', 'Pre-Defense dry run and ISO 25010 sign-off',
            'ACF_01_BSIT_Signed.pdf', '20000000-0000-0000-0000-000000000002/capstone_1/acf_1_ACF_01_BSIT_Signed.pdf',
            'application/pdf', 520400, v_bsit_s1_id,
            'verified', v_adviser_id, NOW() - INTERVAL '2 days', 'Verified and endorsed for Capstone 1 defense.'
        )
    ON CONFLICT (group_id, term, consultation_number) DO NOTHING;

    INSERT INTO public.advisee_observations (
        group_id, adviser_id, term, week_number, observation_date, attendance_status, progress_rating, notes, action_items
    )
    VALUES
        (v_bscs_grp_id, v_adviser_id, 'thesis_1', 6, '2026-10-25', 'present', 4, 'Strong progress on relational schema and Chapter 1 revisions.', 'Complete benchmark script and submit for formal review.'),
        (v_bsit_grp_id, v_adviser_id, 'capstone_1', 6, '2026-10-24', 'present', 5, 'Complete capstone proposal and verified stakeholder letter.', 'Prepare defense presentation slides.')
    ON CONFLICT DO NOTHING;

    -- Initial FSM Audit Log entries (only insert if group has no transition rows yet)
    IF NOT EXISTS (SELECT 1 FROM public.fsm_transitions WHERE group_id = v_bsit_grp_id) THEN
        INSERT INTO public.fsm_transitions (
            group_id, from_term, to_term, from_status, to_status,
            action, performed_by, actor_role, post_defense_cleared, remarks
        )
        VALUES (
            v_bsit_grp_id, 'capstone_1', 'capstone_1', 'in_progress', 'endorsed_for_defense',
            'endorse_for_defense', v_adviser_id, 'adviser', FALSE,
            'All Capstone 1 deliverables and ACF #1 verified; endorsed for proposal defense.'
        );
    END IF;
END $$;

-- ============================================================================
-- 6. Research Standards (Deterministic SQL Rubrics)
-- ============================================================================

INSERT INTO public.research_standards
    (program, term, chapter, section_type, criterion, description, rubric_weight, is_mandatory, sort_order, is_active)
SELECT * FROM (
    VALUES
        ('ALL', NULL::public.curriculum_term, 'Chapter 1', 'Background of the Study', 'Contextual Problem Grounding', 'Establishes institutional, industry, or scientific context supported by verifiable recent citations (within the last 5 years) leading logically to the identified gap.', 1.50, TRUE, 1, TRUE),
        ('ALL', NULL::public.curriculum_term, 'Chapter 1', 'Statement of the Problem', 'Specific & Measurable Sub-Problems', 'Presents one overarching general objective followed by 3 to 5 specific, measurable, and answerable research questions or technical objectives.', 2.00, TRUE, 1, TRUE),
        ('BSCS', NULL::public.curriculum_term, 'Chapter 1', 'Statement of the Problem', 'Algorithmic or Theoretical Contribution', 'Articulates a clear computing research problem involving algorithmic design, formal modeling, optimization, or empirical evaluation rather than purely routine CRUD.', 2.00, TRUE, 2, TRUE),
        ('BSIT', NULL::public.curriculum_term, 'Chapter 1', 'Statement of the Problem', 'Operational Stakeholder Pain Points', 'Identifies concrete organizational workflow bottlenecks for a target beneficiary/client and links them directly to the proposed IT solution.', 2.00, TRUE, 2, TRUE),
        ('ALL', NULL::public.curriculum_term, 'Chapter 1', 'Scope and Delimitations', 'Explicit System Boundaries', 'Clearly distinguishes functional capabilities, target users, dataset/environment constraints, and intentional exclusions.', 1.00, TRUE, 1, TRUE),
        ('ALL', NULL::public.curriculum_term, 'Chapter 2', 'RRL', 'Thematic Synthesis Over Listing', 'Synthesizes literature by theme, method, or finding rather than listing isolated article summaries; highlights contradictions and research gaps.', 2.00, TRUE, 1, TRUE),
        ('ALL', NULL::public.curriculum_term, 'Chapter 2', 'RRL', 'Citation Currency & Scholarly Sources', 'Relies predominantly on peer-reviewed journals and conference proceedings published within the last 5 years using consistent APA 7th edition citations.', 1.50, TRUE, 2, TRUE),
        ('BSCS', NULL::public.curriculum_term, 'Chapter 3', 'Methodology', 'Reproducible Experimental Design & Evaluation Metrics', 'Defines datasets, baseline comparisons, hardware/software testbed, and quantitative evaluation metrics (e.g., accuracy, F1, latency, complexity) sufficient for replication.', 2.50, TRUE, 1, TRUE),
        ('BSIT', NULL::public.curriculum_term, 'Chapter 3', 'Methodology', 'Architecture, Development Lifecycle & ISO 25010 Testing', 'Documents system architecture, database schema, implementation workflow, and structured user acceptance / ISO 25010 software quality evaluation plan.', 2.50, TRUE, 1, TRUE),
        ('ALL', NULL::public.curriculum_term, 'Chapter 4', 'Results and Discussion', 'Evidence-Backed Interpretation', 'Presents tables/charts directly aligned with each Statement of the Problem item and explains results objectively against related work.', 2.00, TRUE, 1, TRUE),
        ('ALL', NULL::public.curriculum_term, 'Chapter 5', 'Conclusions and Recommendations', 'Objective-to-Conclusion Alignment', 'Directly answers each stated problem without introducing unsupported claims and provides actionable recommendations for future work or deployment.', 1.50, TRUE, 1, TRUE)
) AS seed_rows(program, term, chapter, section_type, criterion, description, rubric_weight, is_mandatory, sort_order, is_active)
WHERE NOT EXISTS (
    SELECT 1 FROM public.research_standards existing
    WHERE existing.program = seed_rows.program
      AND existing.chapter = seed_rows.chapter
      AND existing.section_type = seed_rows.section_type
      AND existing.criterion = seed_rows.criterion
);
