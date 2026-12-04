# 04 Data model and API

Proposal, to be confirmed in the first two build days. All new tables need a Postgres and a file store implementation.

## Tables

| Table | Columns | Purpose |
|---|---|---|
| `academy_users` (change) | role, manager_id | From `feat/sso-rbac`, plus `manager_id` (nullable, references a user) |
| `courses` | id, slug, title, category, summary, status (draft, published, archived), body (JSONB: lessons, quiz), pass_mark, created_by, created_at, updated_at, published_at | Admin added courses |
| `certificates` | id (credential ID), user_id, kind (course, program), ref_id, title, name_snapshot, issued_at, revoked_at, revoked_by | One row per issued certificate |
| `learner_events` | id, user_id, type, course_id, lesson_id, seconds, at | Time spent, views, quiz attempts, completions |

- `body` reuses the shape in `src/content/types.ts` (lessons with rich text, quiz questions with options and reasons) so existing components render it.
- Credential ID format: `CIO-` plus a random 10 character code. Random, not sequential, so IDs cannot be guessed.
- `name_snapshot` is personal data. Encrypt it with the helper from `feat/sso-rbac` (`server/crypto.ts`).
- `learner_events` stores user id only, no email. Keep raw rows 180 days, then roll up (decision in `05`).

## Endpoints

| Method and path | Roles | Purpose |
|---|---|---|
| `GET /api/auth/me` (change) | any signed in | Returns role and manager |
| `GET /api/admin/users` | admin | List users, roles, managers |
| `PATCH /api/admin/users/:id/role` | admin | Exists on `feat/sso-rbac` |
| `PATCH /api/admin/users/:id/manager` | admin | Set a person's manager |
| `GET /api/admin/cohort` (change) | admin, manager | Manager gets own team only, enforced in the query |
| `GET /api/courses` | any signed in | Published courses |
| `GET /api/courses/:id` | any signed in | One published course (admin can read drafts) |
| `POST /api/admin/courses` | admin | Create draft |
| `PUT /api/admin/courses/:id` | admin | Edit |
| `POST /api/admin/courses/:id/publish` | admin | Publish or archive |
| `POST /api/certificates/claim` | any signed in | Issue own certificate if completion is proven server side |
| `GET /api/certificates/mine` | any signed in | My certificates |
| `GET /api/admin/certificates` | admin | List all |
| `POST /api/admin/certificates/:id/revoke` | admin | Revoke |
| `GET /verify/:id` | public | Server rendered verify page, name, title, date, status only |
| `POST /api/events` | any signed in | Batched heartbeat and events |
| `GET /api/insights/me` | any signed in | Own insights |
| `GET /api/insights/team` | admin, manager | Team insights, scoped by role |
| `GET /api/insights/org` | admin | Org wide and course funnel |
| `GET /api/insights/export.csv` | admin, manager | CSV, scoped by role |

## Changes to existing code

| File | Change |
|---|---|
| `server/app.ts` | New routes; `requireRole` from `feat/sso-rbac`; mount `/verify/:id` before the SPA catch all in `server/index.ts` |
| `server/store.ts` | New table methods in both stores; migration runner |
| `shared/progress.ts` | Namespaced keys for admin courses; raise or review the per map caps |
| `src/pages/Admin.tsx` | Role aware, manager scope |
| `src/pages/Certificate.tsx` | Generalise, verify link, QR |
| `src/components/Sidebar.tsx` | Menu per role |
| `src/content/index.ts` | Merge static modules with fetched published courses |
| `scripts/api-smoke.ts` | Cases for roles, courses, certificates, insights |

## Rules that protect learners

- A certificate is claimed server side after checking completion in stored progress, never trusted from the browser.
- The verify page shows name, title, issue date and status. No email, no scores, no progress.
- Managers get completion, last active and time spent. They never get quiz answers.
- Every permission check runs on the server and reads the role from the database on each request.
