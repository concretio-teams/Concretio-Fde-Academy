# 01 Current state

Read from the repo at `main` (merge of PR 25), plus the unmerged branches `feat/cohort-redesign` and `feat/sso-rbac`.

## Stack

| Layer | Today |
|---|---|
| Web | React 18, Vite 5, TypeScript, hash router (`#/admin`, `#/learn/...`) |
| API | Express 4 on Node 20 or newer, one file `server/app.ts` |
| Auth | Email and password (bcrypt), Google sign in, JWT in a cookie (`jose`, `jsonwebtoken`) |
| Data | Neon Postgres in production, JSON file `.data/db.json` locally. Two store implementations in `server/store.ts` |
| Hosting | Fly.io (`fly.toml`, `deploy-fly.yml`), `api/index.ts` for a serverless entry |
| CI | Typecheck, build, `test:api` (scripts/api-smoke.ts), `test:sf-path`, starter project tests |
| Tests | Script based smoke tests only. No unit test framework |

## Data model today

| Table | Columns | Note |
|---|---|---|
| `academy_users` | id, email, name, password_hash, google_sub, created_at | No role column on `main` |
| `academy_progress` | user_id, data (JSONB), updated_at | One blob per learner |

- The blob is `ProgressData` in `shared/progress.ts`: lessons viewed, quiz results, exercises, assignments, final exam, Salesforce program items, active `days`, `history`.
- Client and server merge progress with shared pure functions, so both sides must stay compatible.
- Course content (9 modules, 25 lessons, quizzes, exercises, final) is TypeScript in `src/content/`, loaded with `import.meta.glob`.

## Access control today

- `main`: one flag. Emails in `ADMIN_EMAILS` can open `GET /api/admin/cohort` (`isAdmin` in `server/app.ts`). Everyone else is a learner.
- `feat/sso-rbac` (1 commit, 14 files, about 530 added lines): `role` column (admin, manager, learner), `requireRole(...)`, role lookup on every request, `PATCH /api/admin/users/:id/role`, audit log lines, AES-256-GCM encryption of personal data at rest, 41 API checks.
- That branch forked at `22b76be`, before `f0303b4`. It edits `Admin.tsx`, which the cohort redesign rewrote, so expect conflicts there.

## Existing pages that v1 touches

| Page | File | v1 impact |
|---|---|---|
| Cohort progress | `src/pages/Admin.tsx` | Becomes role aware: managers see their team only |
| Certificate | `src/pages/Certificate.tsx` | Generalise to any course, add credential ID and verify URL |
| Overview, Journey, Wall | `src/pages/*.tsx` | Learner home and insight entry points |
| Learn, Practice | `src/pages/Learn.tsx`, `Practice.tsx` | Must render admin added courses with the same components |
| Sidebar | `src/components/Sidebar.tsx` | Navigation per role |

## What this means for the plan

| Finding | Consequence |
|---|---|
| RBAC code exists and is tested | Budget 4 dev days to land and extend, not 8 to build |
| Content is code, not data | Course builder needs a schema, API, editor and renderer: the largest item |
| Progress is one JSONB blob | Time tracking and funnels need a separate events table, not more blob fields |
| Two store implementations | Every new table is written twice (Postgres and file) |
| Hash router | The public verify page must be a server route (`/verify/:id`), not `#/verify` |
| No unit test framework | QA extends `scripts/api-smoke.ts` rather than adding a framework in 3 weeks |
