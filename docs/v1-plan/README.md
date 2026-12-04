# FDE Academy v1 plan

Plan only. No app code is changed by this branch.

| Item | Value |
|---|---|
| Plan date | Fri 4 Dec 2026 |
| Hard end | Thu 24 Dec 2026 |
| Target release | Wed 23 Dec 2026 (24 Dec is the spare day) |
| Team | 2 developers (Dev A, Dev B), 1 QA |
| Working days | 14 build days, Mon 7 Dec to Thu 24 Dec (weekends off) |
| Visual version | `index.html` in this folder (also published as a claude.ai artifact) |

## What v1 delivers

- Role based access control with three profiles: Admin, Manager, Learner.
- New course add by an Admin, in the browser, without a code deploy.
- Certificate generation with a public verify page.
- More insight tracking for learners, managers and admins.
- A profile page and a role aware home for each profile.

## Documents

| File | Content |
|---|---|
| `01-current-state.md` | What the repo does today and what that means for v1 |
| `02-scope-and-roles.md` | In scope, out of scope, role permission matrix, mockup mapping |
| `03-timeline-and-effort.md` | Day by day plan for Dev A, Dev B and QA, person day totals |
| `04-data-model-and-api.md` | New tables, endpoints, and the changes to existing code |
| `05-risks-and-decisions.md` | Risks, open decisions, definition of done |

## Five things to know first

- RBAC is already built on branch `feat/sso-rbac` (roles, Google SSO, encryption). It is behind `main` and conflicts with the cohort page rewrite. Landing it is the first job, not a rewrite.
- The cohort redesign (`feat/cohort-redesign`) must merge to `main` before day 1, or both devs lose a day to conflicts.
- Course content is static TypeScript today. Admin added courses need a database table and a renderer, which is the biggest item (7 dev days).
- Certificates exist as printable pages for the Salesforce levels and the final exam. v1 adds issue records, credential IDs and a public verify page.
- 25 dev days and 13 QA days are committed against 28 and 14 available. The 4 spare days (3 dev, 1 QA) are the only protection against surprises.
