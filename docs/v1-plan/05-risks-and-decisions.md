# 05 Risks, decisions and definition of done

## Risks

| Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|
| `feat/sso-rbac` conflicts with the cohort redesign | High | 1 to 2 days lost | Merge redesign first; Dev A owns the rebase on day 1 and 2 |
| Course builder grows (media, ordering, versioning) | High | Misses M2 | v1 is text, code and links only; one version, edit in place |
| Admin course progress breaks the shared progress merge | Medium | Data loss for learners | Namespaced keys, merge unit cases in `api-smoke.ts`, QA seeds old and new progress |
| Production migration on live Neon data | Medium | Outage | Backup first, dry run on a Neon branch copy on day 12, additive changes only |
| Events table grows fast | Medium | Slow insights, storage cost | Batch heartbeats every 30 seconds, 180 day retention, indexes on user and course |
| Public verify page leaks data or gets scraped | Low | Privacy | Random IDs, minimal fields, rate limit, QA leak check on day 9 |
| Only 4 spare days | High | Slip past 24 Dec | Cut stretch items first, keep a hard feature freeze on 21 Dec |
| One QA is a single point of failure | Medium | No testing coverage | Devs write the API smoke cases for their own work; QA reviews them |
| Release on the last day | Medium | No room to fix | Release Wed 23 Dec, 24 Dec is the spare day |

## Decisions needed by Mon 7 Dec

| Decision | Recommended default |
|---|---|
| Approve landing `feat/sso-rbac` (includes encryption with `DATA_KEY`) | Yes, it is built and has 41 checks |
| Who sets a person's manager | Admin, by hand in v1; Zoho People later |
| Certificate format | Browser print to PDF with print styles; server PDF only if time remains |
| What earns a certificate for admin courses | Pass the course quiz at the pass mark |
| Course content format | Existing rich text markup in a text editor with preview, no WYSIWYG |
| Event retention | 180 days raw, then daily roll up |
| Who counts as "team" | Everyone whose `manager_id` is the manager, direct reports only |
| Merge `feat/cohort-redesign` before day 1 | Yes |

## Stretch (cut first)

| Item | Effort |
|---|---|
| LinkedIn "Add to profile" link on the certificate | 0.5 dev day |
| Server generated PDF certificate | 1.5 dev days |
| Nudge a stalled learner from the team page | 1 dev day |
| Recommended next course on the learner home | 1 dev day |

## Definition of done for v1

- [ ] An Admin can add, edit and publish a course and a Learner can complete it, with no code deploy.
- [ ] Each of the three roles sees only its own pages and data, proven by the QA matrix.
- [ ] A Manager sees only direct reports, in the UI and in the API.
- [ ] A certificate is issued after completion, has a credential ID, and verifies at `/verify/:id`. Revoked IDs show as revoked.
- [ ] Learner, Manager and Admin insights match seeded test events exactly.
- [ ] Existing lessons, quizzes, Salesforce path and cohort page still work (regression pass).
- [ ] CI is green (typecheck, build, `test:api` with the new cases).
- [ ] Production migration done with a backup taken first.
- [ ] README and `.env.example` list every new variable.
