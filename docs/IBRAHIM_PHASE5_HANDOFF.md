# Ibrahim — Phase 5 handoff

Scope: admin endpoints and S17, S18, S20–S23 only. No Phase 6 deployment, category CRUD, visitor/vendor service implementation, or shared auth changes. Base: `dev` at `f01547ad61fc996eac521a58d579db84346ef0b4`.

## Commit explanations

These are incremental pieces of one AI-assisted implementation session, not evidence of independent working days or manual authorship. Review the code and be able to explain it before submitting.

1. Admin schemas: allow only explicitly supported input; validate ids, dates, passwords, hours, filters and reasons.
2. Admin services: calculate dashboard summaries and enforce vendor, content, permission, event and offer rules using existing MongoDB models.
3. Admin HTTP layer: protect all routes with the existing JWT/admin middleware, validate input, and delegate to services.
4. Persistence tests: specify full workflows against the isolated MongoDB test helper, including rollback and history preservation. These need a working MongoDB environment to execute.
5. HTTP/input tests: verify all 22 routes, wrong roles, bad fields, date boundaries and HTTP errors without database persistence.
6. Service-rule tests: exercise hashing, creation rollback, status races, permission rules, event review and soft removal with mocked models.
7. Admin client: one function per endpoint, the agreed token/base URL conventions, network failures and field errors.
8. API workspace: load admin data from the server, show loading/retry states, cancel stale loads, and avoid treating refresh failure as mutation failure.
9. Vendor account form: one server request creates linked business/representative; form error handling keeps field messages.
10. Other admin screens: use server aggregates and explicit pending-event decisions, without changing the KFUPM layout.
11. Frontend tests: mock the admin API boundary, test successful and failing saves, preserve keyboard/accessibility checks, and update the combined-app test at that boundary.
12. Postman: provide an Admin folder with all 22 endpoint examples, ready to copy into Khaled's collection.
13. Documentation/declaration: document requests, responses, verification limits, teammate dependencies and actual AI assistance.

## Verification completed

- Root `npm test`: 59 passed.
- `server/` `npm test -- tests/unit`: 111 passed, including the foundation's unit tests. Model/service boundaries are mocked in admin HTTP and service-rule tests.
- Root `npm run build`: passed.
- Root `npm run lint`: no errors; four existing Fast Refresh warnings.
- Existing auth/request/model/config files were not edited. `server/src/routes/index.js` only gained the admin import and mount.
- No credentials, `.env`, generated build output or dependencies should be staged in the commits.

## Before merging / submitting

- [ ] Run `server/tests/api/admin.test.js` and the existing auth/request integration suites on a machine that allows MongoDB to start. This environment blocked it; mock-based tests do not replace this check.
- [ ] Merge Mohammed's API-based AuthContext, then verify actual browser login, token expiration/sign-out, and every admin screen against MongoDB. The Phase 4 mock login is not sufficient.
- [ ] Verify a new club submission after Abdulrahman's `/api/events` lands. Seeded event review does not test that submission path.
- [ ] Import the Admin Postman folder into Khaled's shared collection. Run the read/write examples against a test database and retain actual results.
- [ ] Ask Khaled to review Ibrahim's PR into `dev`; no PR or remote push is created by this local implementation.
- [ ] Export the full real AI conversation into the Phase 5 evidence ZIP. This file and AI_USAGE are not substitutes for that conversation.
- [ ] Review/sign the course AI declaration yourself and obtain genuine teammate signatures; none are fabricated here.

## Intentional limits

Vendor-account creation uses compensating deletion if user creation fails. This works on standalone MongoDB but cannot provide transaction-level crash guarantees. The foundation's audit helper is best-effort. Large admin lists are unpaginated for the student project's current scope; dashboard statistics use database aggregation and do not load all service-request records into the browser. Event edit and review are separate API operations, and the UI reports partial success if review fails after editing.
