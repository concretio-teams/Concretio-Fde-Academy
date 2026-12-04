# 03 Timeline and effort

## Calendar

| Date | Event |
|---|---|
| Fri 4 Dec | Plan sign off, merge `feat/cohort-redesign` to `main`, decisions in `05` answered |
| Mon 7 Dec | Build day 1 |
| Mon 21 Dec | Feature freeze at end of day |
| Tue 22 Dec | Full regression, bug fixes only |
| Wed 23 Dec | Release candidate, UAT, go or no go, production release |
| Thu 24 Dec | Spare day: fixes, production smoke test. Hard end |

Weekends are off. Dev A leans backend and data, Dev B leans frontend. Both can cover each other.

## Effort in person days

| Work item | Dev A | Dev B | QA | Total |
|---|---|---|---|---|
| Platform: migrations, both stores, CI, staging | 2 | 0 | 1 | 3 |
| RBAC: land branch, manager scoping, guards, user page | 3.5 | 1 | 2 | 6.5 |
| Profiles and role aware home | 0 | 2 | 1 | 3 |
| Course add: API and store | 3 | 0 | 0 | 3 |
| Course add: builder, catalog, player | 0 | 4 | 2.5 | 6.5 |
| Certificates | 2 | 1.5 | 1.5 | 5 |
| Insights | 2.5 | 2.5 | 1.5 | 6.5 |
| Smoke test extension, regression, UAT | 0 | 0 | 3.5 | 3.5 |
| Hardening, docs, release notes | 0 | 1 | 0 | 1 |
| Committed | 13 | 12 | 13 | 38 |
| Available (14 days each) | 14 | 14 | 14 | 42 |
| Spare | 1 | 2 | 1 | 4 |

- Estimates include code review between the two devs. Dev B also absorbs QA bug fixes.
- Spare is about 10 percent. That is thin. If anything slips, cut from the "stretch" list in `05`, not from QA time.
- No licence or infrastructure cost is added: Neon, Fly.io and Google sign in are already in use. Check Neon plan storage limits before the events table grows (not verified).

## Dev A (backend and data)

| Day | Date | Task |
|---|---|---|
| 1 | Mon 7 Dec | Versioned migration runner for both stores; rebase `feat/sso-rbac` on `main` |
| 2 | Tue 8 Dec | Resolve `Admin.tsx` conflict, API smoke green, deploy to staging |
| 3 | Wed 9 Dec | `manager_id`, team scoped cohort API, role and manager management endpoints |
| 4 | Thu 10 Dec | RBAC fixes from QA; `courses` table and CRUD, draft and publish |
| 5 | Fri 11 Dec | Course validation against the lesson schema; list published, get by id |
| 6 | Mon 14 Dec | Progress and quiz keys for admin courses; sanitise caps in `shared/progress.ts` |
| 7 | Tue 15 Dec | `certificates` table; issue on completion; credential ID |
| 8 | Wed 16 Dec | Public `/verify/:id` server route, rate limit; admin list and revoke |
| 9 | Thu 17 Dec | `learner_events` table, heartbeat endpoint, per learner aggregates |
| 10 | Fri 18 Dec | Team and org aggregates, course funnel, quiz item stats, CSV |
| 11 | Mon 21 Dec | Integration fixes, extend `api-smoke.ts`, feature freeze |
| 12 | Tue 22 Dec | Regression bug fixes |
| 13 | Wed 23 Dec | Backup, production migration, release |
| 14 | Thu 24 Dec | Spare, production smoke test |

## Dev B (frontend)

| Day | Date | Task |
|---|---|---|
| 1 | Mon 7 Dec | `role` in the auth client; navigation and route guards per role |
| 2 | Tue 8 Dec | Profile page, role aware sidebar |
| 3 | Wed 9 Dec | Home for Learner, Manager, Admin |
| 4 | Thu 10 Dec | Course builder: details and lesson editor with live preview |
| 5 | Fri 11 Dec | Course builder: quiz editor, save draft, publish |
| 6 | Mon 14 Dec | Admin course list, learner catalog |
| 7 | Tue 15 Dec | Render admin courses with existing Learn and Quiz components, completion state |
| 8 | Wed 16 Dec | Certificate page for any course, print styles, verify link and QR |
| 9 | Thu 17 Dec | Learner "My insights" page |
| 10 | Fri 18 Dec | Manager team insights, admin funnel, CSV buttons |
| 11 | Mon 21 Dec | Empty states, accessibility, phone layout, feature freeze |
| 12 | Tue 22 Dec | Regression bug fixes |
| 13 | Wed 23 Dec | Release notes, docs, UAT fixes |
| 14 | Thu 24 Dec | Spare |

## QA

| Day | Date | Task |
|---|---|---|
| 1 | Mon 7 Dec | Test plan, three role test accounts, fixtures, baseline run of existing flows |
| 2 | Tue 8 Dec | RBAC test matrix (3 roles by every page and endpoint), extend `api-smoke.ts` |
| 3 | Wed 9 Dec | Test RBAC on staging: role change, removed user, manager scope |
| 4 | Thu 10 Dec | RBAC retest, profile and home checks |
| 5 | Fri 11 Dec | Course builder cases: validation, draft, publish, edit published |
| 6 | Mon 14 Dec | Catalog and player: progress, quiz scoring, resume |
| 7 | Tue 15 Dec | Course add end to end, existing courses regression |
| 8 | Wed 16 Dec | Certificate: issue, duplicate, revoke, tampered ID, print on Chrome and Edge |
| 9 | Thu 17 Dec | Verify page: no personal data leak, rate limit, wrong ID |
| 10 | Fri 18 Dec | Insights: seed known events, compare every number, role scoping |
| 11 | Mon 21 Dec | Insights fixes retest, freeze build |
| 12 | Tue 22 Dec | Full regression, all roles, desktop and phone |
| 13 | Wed 23 Dec | UAT with 2 or 3 real users, go or no go |
| 14 | Thu 24 Dec | Production smoke test |

## Milestones

| Milestone | Date | Evidence |
|---|---|---|
| M1 RBAC on staging | Wed 9 Dec | QA matrix passes for the three roles |
| M2 Admin can publish a course | Fri 11 Dec | A new course appears in the catalog without a deploy |
| M3 Learner completes an admin course | Tue 15 Dec | Progress and quiz saved |
| M4 Certificate verifiable | Thu 17 Dec | Public verify page shows valid, revoked and unknown IDs |
| M5 Insights live | Fri 18 Dec | Numbers match the seeded events |
| M6 Feature freeze | Mon 21 Dec | No new work after this |
| M7 Release | Wed 23 Dec | Production smoke test green |
