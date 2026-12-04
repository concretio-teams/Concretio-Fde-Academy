# Concretio Learning v1 plan

This is a plan only, and no app code changes on this branch. It is based on `main`, and RBAC is built from scratch.
The FDE Academy becomes a learning platform with roles and many courses. FDE is one course on it.
The visual version is in `index.html` in this folder.

| Item | Date |
|---|---|
| Build starts | Mon 7 Dec 2026 |
| Onboarding live (gate) | Tue 15 Dec |
| Feature freeze | Mon 21 Dec |
| Release | Wed 23 Dec (24 Dec is spare) |
| Team | 2 dev (Dev A backend, Dev B frontend), 1 QA |
| Load | 39 of 42 person days |

## Do first: what learners need to start onboarding (by Tue 15 Dec)

| # | Item | Owner | Dates |
|---|---|---|---|
| 1 | Roles from scratch: `role` column (admin, manager, learner), `manager_id`, server role checks, admins seeded from `ADMIN_EMAILS`, admin user page | Dev A, Dev B | Mon 7 to Tue 8 |
| 2 | `courses` table in both stores. FDE content is registered as course 1 with no content change, so existing progress stays valid | Dev A | Wed 9 to Fri 11 |
| 3 | Catalog, course home, role aware menu, profile page | Dev B | Tue 8 to Thu 10 |
| 4 | Admin course builder: lessons (text, code, links), one quiz, draft, publish | Dev A API, Dev B UI | Fri 11 to Mon 14 |
| 5 | Onboarding content entered on staging | Content owner | Mon 14 |
| 6 | Role matrix, onboarding run as a learner, backup, migrate, release | QA, Dev A | Tue 15 |

Gate: every employee can sign in, see Onboarding and FDE in the catalog, and start onboarding.

## Phase 2 (Wed 16 to Mon 21 Dec)

- **Certificate generation:** issued on course completion, with a credential ID, a public `/verify/:id` page and admin revoke.
- **Learner insights:** time spent, quiz accuracy and completion. Learners get My insights, managers get a team view of their direct reports, and admins get an org view and CSV.

Not in v1: learning paths, rule based assignment, Zoho People sync, due dates and reminders, badges.

## Effort (person days)

| Work | Dev A | Dev B | QA | Total |
|---|---:|---:|---:|---:|
| Roles and profiles | 2 | 1 | 3 | 6 |
| Courses table, catalog, FDE as course 1 | 3 | 3 | 2 | 8 |
| Admin course builder | 1 | 2 | 1 | 4 |
| Onboarding launch | 1 | 1 | 1 | 3 |
| Certificates | 2 | 2 | 2 | 6 |
| Insights | 2 | 2 | 1 | 5 |
| Regression, fixes, release | 2 | 2 | 3 | 7 |
| **Committed** | **13** | **13** | **13** | **39** |

There is no new infrastructure cost. The estimates are a judgement call, so the devs should confirm them on Mon 7 Dec.
If anything slips, cut the insights team and org views first. Never cut QA time or the onboarding gate.

## Decide by Mon 7 Dec

| Decision | Suggested |
|---|---|
| Who writes the onboarding content | HR or the people team, delivered by Fri 11 |
| Who sets each person's manager | Admin, by hand in v1 |
| What earns a certificate | Every lesson done and the quiz passed |
| Certificate format | Page with print to PDF |
| Who can sign in | Company Google accounts only (`ALLOWED_EMAIL_DOMAINS`) |
