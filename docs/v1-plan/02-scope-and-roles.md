# 02 Scope and roles

## In scope for v1

| Area | v1 delivers |
|---|---|
| RBAC | Land `feat/sso-rbac`; roles admin, manager, learner; manager to team link; route and API guards; user and role management page |
| Course add | Admin course builder: details, lessons (existing rich text markup), quiz, draft and publish; catalog; learners take it with the existing lesson and quiz components |
| Certificates | Issue record with credential ID on course or program completion; certificate page for any course; public verify page; admin list and revoke |
| Insights | Events table; time spent; streak; quiz accuracy and weak topics; learner "My insights"; manager team view; admin course funnel; CSV export |
| Profiles | Profile page per user; role aware home and navigation for Admin, Manager, Learner |

## Out of scope for v1 (mockup items kept for later)

| Item | Why it waits |
|---|---|
| Learning paths and rule based assignment | Needs HR data (department, role, join date) and a rules engine |
| Zoho People sync | Integration plus credentials; manager to team link is set by hand in v1 |
| Mandatory and due dates, reminder emails | Needs assignments first and an email provider |
| Badges and proof review by a mentor | Second credential type; certificates come first |
| LinkedIn "Add to profile" button | Half a day once verify URLs exist; stretch item |
| Public marketing page, notifications, comments | Not in the five v1 goals |
| Rich media in lessons (video upload, images) | Text, code and links only in v1 |

## Role permission matrix

| Capability | Admin | Manager | Learner |
|---|---|---|---|
| Take courses, quizzes, exercises | Yes | Yes | Yes |
| View own progress, insights, certificates | Yes | Yes | Yes |
| Edit own profile and sharing choice | Yes | Yes | Yes |
| View team progress and insights | All people | Own team only | No |
| Export team CSV | All people | Own team only | No |
| View org wide insights and course funnel | Yes | No | No |
| Create, edit, publish, archive courses | Yes | No | No |
| Issue or revoke a certificate | Yes | No | No |
| Change user roles | Yes | No | No |
| Assign a manager to a person | Yes | No | No |
| See other people's quiz answers | No | No | No |

- Quiz answers stay private to the learner, matching the mockup rule. Managers see scores and completion only.
- `ADMIN_EMAILS` stays as break glass admin access, as on `feat/sso-rbac`.
- The server decides every permission. The UI hides links for clarity only.

## Mockup mapping

Source: `mockup-a (1).html`, "Concept A: Concretio Campus".

| Mockup screen | v1 | Later |
|---|---|---|
| Home (employee) | Learner home: next step, my insights, certificates | Recommended for your role |
| Catalog and My courses | Catalog of published courses, my courses | Filters by department |
| Badges and certificates | Certificates only | Badges, LinkedIn button |
| My team (manager) | Team table with completion, last active, time spent | Nudge, proof review |
| Reports | Insights for team and org, CSV | Appraisal and compliance reports |
| Assignments, learning paths | Not in v1 | Phase 2 |
| Courses (admin) and course builder | In v1 (details, lessons, quiz, publish) | Badge rule, path link |
| Public verify page | In v1 | LinkedIn prefill |
