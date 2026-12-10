# Gabay — Thesis & Capstone Lifecycle and Collaboration System

Gabay is a web-based lifecycle governance and collaboration platform for **BSCS** and **BSIT** students, faculty advisers, and program coordinators.

## Architecture Overview

- **`/supabase`**: Supabase PostgreSQL schema (`schema.sql`) with RBAC, append-only `fsm_transitions` audit log, `manuscript_versions.extracted_text`, Row Level Security (RLS), private Object Storage buckets (`manuscripts`, `acfs`), and an end-to-end `seed.sql` (1 Coordinator, 1 Adviser, 1 BSCS group, 1 BSIT group, and deterministic `research_standards` rows).
- **`/backend`**: Python FastAPI REST service housing all business logic, FSM rules & guards (`submit_for_review` draft+ACF guard, adviser `endorse_for_defense`, coordinator `advance_term`/`archive_project`/`rollback`), `python-docx` + `PyMuPDF (fitz)` text extraction, Supabase Storage uploads & signed URLs, analytics reporting, and the mocked `POST /api/evaluations/analyze` endpoint (real deterministic SQL lookup on `research_standards` + assembled prompt context + `# TODO: Plug in Qwen 2.5 Serverless Inference` hook).
- **`/frontend`**: Next.js (App Router), React, TypeScript, and Tailwind CSS UI deployable to Vercel. Contains zero Next.js Route Handlers for business logic or database access—communicates strictly with the FastAPI backend via `src/lib/api.ts` (`NEXT_PUBLIC_API_URL=http://localhost:8000/api`).

---

## End-to-End Local Setup & Testing

### 1. Supabase Database & Storage
1. Create a Supabase project.
2. Open the **SQL Editor** and run [`supabase/schema.sql`](supabase/schema.sql).
3. Run [`supabase/seed.sql`](supabase/seed.sql) to provision demo Auth users, profiles, 1 BSCS group, 1 BSIT group, sample milestones/tasks/ACFs/manuscripts, and `research_standards` rows.

**Seeded Test Credentials** (password for all accounts: `GabayPass123!`):
- **Coordinator:** `coord.villanueva@gabay.edu.ph`
- **Adviser:** `dr.santos@gabay.edu.ph`
- **BSCS Student (Group 1 · Thesis 1):** `maria.reyes@gabay.edu.ph`
- **BSIT Student (Group 2 · Capstone 1, Endorsed):** `kenji.tan@gabay.edu.ph`

### 2. Python FastAPI Backend (`/backend`)
Requires Python 3.11+:
```powershell
cd backend
python -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env   # Fill in SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, SUPABASE_JWT_SECRET, DATABASE_URL
pytest                        # Run FSM unit tests
uvicorn app.main:app --reload --port 8000
```

Interactive OpenAPI docs will be available at `http://localhost:8000/docs`.

### 3. Next.js Frontend (`/frontend`)
```powershell
cd frontend
npm install
Copy-Item .env.example .env.local   # Fill in NEXT_PUBLIC_API_URL=http://localhost:8000/api + Supabase Auth URL/anon key
npm run dev
```

Open `http://localhost:3000`.
