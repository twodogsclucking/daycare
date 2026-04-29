# Daycare.mn — Unified Project State

---

## HOW TO USE THIS FILE

This file is the single handoff document between the **Project Manager (PM)** and the **Developer**.

### PM Turn
Triggered by the user saying **"@agent-project-manager Your turn"**.

The PM agent must:
1. Read this entire file (Sections 1–3).
2. Read `sprint-history.md` only if historical context is explicitly needed.
3. Conduct a sprint retrospective based on Section 3.
4. Write the next sprint plan into **Section 2**, replacing the previous plan entirely.
5. Clear Section 3 and write a brief PM handoff note (open questions, decisions made, context for the dev).
6. Save the file.
7. **STOP. Do not invoke the developer agent. Do not auto-continue.**
8. Report back to the user: *"Sprint [N] planning is complete. Section 2 has been updated. Say 'Developer's turn' to begin implementation."*

### Developer Turn
Triggered by the user saying **"Developer's turn"**.

The developer must:
1. Read Section 2 fully before touching any code.
2. Implement everything in the sprint plan.
3. Run `tsc --noEmit`, boot check, and any relevant tests.
4. Write the completion report into **Section 3**, replacing the PM's handoff note.
5. Save the file.
6. Stop and await the next PM turn.

### Rules
- Section 2 contains **only the current sprint plan** (previous plan is gone).
- Section 3 contains **only the current sprint's dev report** (previous report moves to `sprint-history.md`).
- Historical sprint reports live in `sprint-history.md` — neither the PM nor dev reads it routinely.

---

## SECTION 1: PROJECT BLUEPRINT (Read-Only)

### 1.1 Project Overview
Daycare.mn is a SaaS platform for kindergartens in Mongolia. It supports web (Next.js) with eventual mobile apps (React Native). Role-based access, real-time chat, CCTV streaming, and QPay payment integrations.

### 1.2 Tech Stack
- **Infrastructure:** Docker & docker-compose
- **Frontend:** Next.js (React), TypeScript, Tailwind CSS, shadcn/ui
- **Backend:** Node.js, Express v5, TypeScript
- **Database:** PostgreSQL with Prisma ORM v7 (`prisma.config.ts` + `@prisma/adapter-pg`)
- **Storage:** Cloudflare R2 / AWS S3
- **Real-time:** Socket.io
- **Media Server:** MediaMTX (RTSP → WebRTC/HLS)

### 1.3 Roles
- **SUPER_ADMIN** — platform operations, school onboarding
- **SCHOOL_ADMIN** — manages teachers, classes, billing, CCTV config
- **TEACHER** — student logs, newsfeed posts, parent messaging
- **PARENT** — views child's info, pays via QPay, CCTV access

### 1.4 Database Schema (current — post all migrations)
- `User`: id, email, passwordHash, role, createdAt, updatedAt
- `School`: id, name, qpayConfig (Json?), qpayCallbackSecret (String?), superAdminId
- `Class`: id, name, schoolId, teacherId, cctvUrl
- `Student`: id, name, classId, parentId
- `Post`: id, content, imageUrl, classId, authorId, createdAt, updatedAt
- `Log`: id, type (DROPOFF/PICKUP/NOTE), content, photoUrl, studentId, authorId, createdAt, updatedAt
- `Message`: id, content, senderId, receiverId, createdAt, updatedAt
- `Invoice`: id, amount (Decimal 10,2), status (PENDING/PAID), qpayInvoiceId?, studentId, createdAt, updatedAt
- `Payment`: id, invoiceId, qpayInvoiceId, qpayPaymentId, status (String), amount (Decimal 10,2), receivedAt, signatureValid
- `ParentLinkCode`: id, code (unique), studentId, createdById, expiresAt, consumedAt?, consumedById?
- `Upload`: id, ownerId, storageKey (unique), mimeType, sizeBytes, status (PENDING/COMPLETED), createdAt, completedAt?

### 1.5 Backend Conventions (load-bearing — never break)
- `{ error: '...' }` for domain errors; `{ message: '...' }` for auth/middleware
- 404-over-403 for existence-leak prevention on id-addressed resources
- Never bare `include: { user: true }` — always explicit `select: { id, email, role }`
- `parsePageParam` lives in `backend/src/lib/pageParam.ts`
- DB-hitting ownership helpers live in `backend/src/lib/ownership.ts` only
- Pure helpers (no DB) stay private in the controller that needs them
- YAGNI: extract shared helpers at the third caller, not the second
- Manual guards only — no Zod
- `req.params['id'] as string` cast (Express v5 types params as `string | string[]`)
- External integrations: interface in `types/`, implementations in `services/`, factory `get*Client()`
- Authenticated REST routes: `express.json()` (app-level). Webhook routes: `express.raw()` (route-level, manual JSON parse after HMAC verify)
- Test helpers live under `backend/tests/helpers/` (NOT `backend/src/lib/`) — `tests/helpers/index.ts` is the project's only barrel file
- Test files create suite-scoped users via `createTestUser({ label, suffix, role })` from `tests/helpers`; do not redeclare `FAKE_HASH` or mint JWTs inline

### 1.6 Completed Sprints
- **Sprints 1–6:** Project setup, auth, school/class/student CRUD
- **Sprint 7:** Parent link codes (generate + redeem)
- **Sprint 8:** Student logs (TEACHER creates, TEACHER+PARENT read)
- **Sprint 9:** Class posts / newsfeed
- **Sprint 10:** (renumbered to align with PM sprint counting)
- **Sprint 11:** (renumbered)
- **Sprint 12:** 1-on-1 messaging (TEACHER↔PARENT, shared-student guard)
- **Sprint 13:** Invoice CRUD + `parsePageParam` extraction
- **Sprint 14:** QPay scaffolding (config endpoints, stub client, callback handler, `createInvoice` QPay branch)
- **Sprint 15:** Callback hardening — raw-body HMAC, `Payment` audit model, vitest test suite (10/10 tests passing)
- **Sprint 16:** Payment & invoice read APIs for SCHOOL_ADMIN (`GET /schools/:id/invoices`, `GET /invoices/:id/payments`) + integration tests (9 tests)
- **Sprint 17:** Invoice read-path test coverage — `invoicePayments.test.ts` (7 tests), `invoicesListByRole.test.ts` (9 tests); 35/35 tests total across all backend test files
- **Sprint 18:** File upload service — stub-first (`StorageClient` interface, `StorageStubClient`/`StorageRealClient`, `getStorageClient()`), `Upload` Prisma model, 4 endpoints (`POST /presign`, `POST /:id/complete`, `GET /:id`, `GET /`); 46/46 tests passing
- **Sprint 19:** Frontend Feature 1 — SUPER_ADMIN Schools UI (`/schools` list, `/schools/new` create, `/schools/[id]` detail) + `RoleGate` component + `api.ts` error-shape fix + role-keyed dashboard nav; `tsc --noEmit` clean, lint clean, production build clean
- **Sprint 20:** Backend test fixture extraction (`tests/helpers/users.ts` + barrel), `school.controller.ts` hardening (all domain errors `{ error }`, 403→404 existence-leak fix in `getSchool`/`updateSchool`), first schools integration test file (20 tests); 66/66 tests passing across 6 files
- **Sprint 21:** Frontend Feature 2 — SCHOOL_ADMIN Classes UI (`/classes` list, `/classes/new` create, `/classes/[id]` detail) + `useMySchool` hook + dashboard "🎒 Classes" nav; `tsc` clean, lint clean, build clean (11 routes)
- **Sprint 22:** Backend hardening — `class.controller.ts` `{ error }`/404-over-403 fixes (12 edits, 3×404-over-403 conversions, 2 intentional 403s retained) + `backend/tests/classes.test.ts` (20 tests, 86 total across 7 files); `tsc` clean
- **Sprint 23:** Frontend Feature 3 — SCHOOL_ADMIN Students UI (`/students` list, `/students/new` create, `/students/[id]` detail) + dashboard "👧 Students" nav; 86/86 backend tests verified green; `tsc` clean, lint clean, build clean (14 routes)
- **Sprint 24:** Backend hardening — `student.controller.ts` 12 surgical edits (3 × 404-over-403 conversions, 2 intentional 403s retained, 7 pure shape changes) + new `backend/tests/students.test.ts` (21 tests across 5 describes); 107/107 tests passing across 8 files; `tsc --noEmit` clean
- **Sprint 25:** Parent-link-code workflow — `parentLink.controller.ts` hardening (4 surgical edits, 1×404-over-403 conversion) + generate route widened to `SCHOOL_ADMIN+TEACHER` + new `parentLinks.test.ts` (16 tests, **123/123 across 9 files**); frontend: "Generate link code" Card on `/students/[id]` (3-state render), new PARENT `/redeem` page, dashboard PARENT nav. `tsc + lint + build` clean (15 routes).
- **Sprint 26:** TEACHER + PARENT frontend slices — new `/my-students` (TEACHER list), `/children` (PARENT list), `/children/[id]` (PARENT thin detail); `/students/[id]` widened to SCHOOL_ADMIN+TEACHER with role-aware breadcrumb + copy-to-clipboard; `/redeem` success shows student name + "View my children" CTA; dashboard ROLE_NAV populated for both roles. `tsc + lint + build` clean; **18 frontend routes**.
- **Sprint 27:** Daily logs end-to-end — new `backend/tests/studentLogs.test.ts` (32 tests, **155/155 total**); TEACHER "Add log entry" Card on `/students/[id]` (type select + textarea + submit); PARENT "Recent logs" section on `/children/[id]` (fetches last 20, renders via new `LogList` component); `tsc + lint + build` clean; 18 routes unchanged.
- **Sprint 28:** Class posts (newsfeed) + TEACHER read-side logs — new `backend/tests/posts.test.ts` (45 tests, **200/200 total**); TEACHER "New post" Card on `/classes/[id]` (TEACHER+author-only) + "Posts" feed (all allowed roles); new PARENT `/children/[id]/class-feed` page; "View class feed" button on `/children/[id]`; TEACHER "Recent logs" section on `/students/[id]` (auto-refreshes after log submit); new `PostList` component; `RoleGate` on `classes/[id]` widened to SCHOOL_ADMIN+TEACHER; `tsc + lint + build` clean; **19 routes**.

### 1.7 Frontend Conventions (load-bearing — never break)
- Forms: `react-hook-form` + `zodResolver` (frontend-only — backend stays manual-guards).
- Auth state: `AuthProvider` with `js-cookie` JWT (`daycare_token`, 7-day, sameSite: lax). `useAuth()` exposes `{ user, token, isLoading, login, logout }`. `isLoading` is lazily initialised from cookie presence — true only when a token exists and `/auth/me` is in-flight.
- Authenticated requests: `api.get/post/patch/delete(path, body?, token)` from `lib/api.ts`. Never inline `fetch`.
- Error display: sonner `toast.error(err.message)` — `lib/api.ts` extracts `{error}` (preferred) or `{message}` from the response body.
- Role-restricted pages: wrap in `<RoleGate allow={[...]}>` (`components/RoleGate.tsx`). Redirects to `/dashboard` for unauthorised, `/login` for unauthenticated.
- Role-keyed nav lives in the dashboard's `ROLE_NAV` constant. Empty arrays render nothing — no "coming soon" links.
- Button-as-link pattern: `<Link href="..."><Button ...>label</Button></Link>` — the Button component (`@base-ui/react/button`) has no `asChild` prop; wrapping with Next `Link` is the correct pattern.
- Next.js 16: `params` is a Promise. Always check `node_modules/next/dist/docs/` for current signatures before relying on memory.

---

## SECTION 2: CURRENT SPRINT PLAN (PM → Dev)

**Sprint 31 — Untested-Controller Hardening: Messaging + Invoice Write Paths**

**Sprint 31 Kickoff Note (PM, 2026-04-29):** Sprint 30 closed cleanly — three new files, two surgical edits, zero backend changes, 200/200 tests held, route count hit the exact target (21), every YAGNI/Pattern B/404-over-403 directive landed first try. The PARENT invoice read flow is now reachable from the dashboard tile *and* the `/children/[id]` contextual button (Sprint 29's "widen-must-add-nav" rule held). **What carries forward as project conventions:** (1) presentation components own no fetching (`PostList`/`LogList`/`InvoiceList` pattern); (2) the `reloadTick`-bumped-from-handler retry pattern is now the canonical way to re-run a fetch effect without tripping `react-hooks/set-state-in-effect`; (3) Pattern B JSX copy (no contractions) is the default.

**Conventions hardened in Sprint 28–30 that carry forward:**
- Combined-error 404 strings on every controller — both "not found" and "no claim" return `{ error: '<Resource> not found' }`. Tests assert exact body equality.
- Test files use `makeSuiteSuffix()` once, `createTestUser({ label, suffix, role })` per user, reverse-FK `afterAll` teardown, `await prisma.$disconnect()` at the end. No inline JWT minting, no inline `FAKE_HASH`.
- Domain errors return `{ error: '...' }`; auth/middleware returns `{ message: '...' }`. Tests assert one or the other, never mix.
- 401 tests check `expect(res.body).toHaveProperty('message')` (auth middleware shape), 403 tests check `expect(res.status).toBe(403)` only (rbac middleware shape varies per route, body assertion not load-bearing).

---

**Answers to dev's open questions (from Sprint 30 report):**

1. **Untested controllers — ANSWERED THIS SPRINT (this is the entire sprint).** Two new test files: `messages.test.ts` (covers `message.controller.ts` end-to-end) and `invoiceWrites.test.ts` (covers `invoice.controller.ts` POST `/`, POST `/:id/pay`, DELETE `/:id` — the three branches not covered by Sprint 16/17 read-path tests).
2. **`payment.controller.ts` does NOT exist as a separate controller.** This was a recurring misread in prior dev reports. Payment data is exposed only via `invoice.controller.ts:listInvoicePayments` and is already covered by `invoicePayments.test.ts` (Sprint 17). The QPay callback writer lives in `qpayCallback.controller.ts` and is covered by `qpayCallback.test.ts` (Sprint 15). **There is no payment-controller test file to write.** Stop flagging this.
3. **1-on-1 messaging frontend — STILL DEFERRED.** Doing it the same sprint as the backend test hardening would split focus and break the "one shape per sprint" pattern. The backend tests this sprint protect the future FE work.
4. **PARENT pay flow / QPay QR — STILL DEFERRED.** Requires backend route widening on `POST /invoices/:id/pay` (currently SCHOOL_ADMIN-only by design — see `invoice.routes.ts:14`), a PARENT-facing pay endpoint that triggers QPay QR generation, and a frontend QR renderer. That is a multi-deliverable sprint of its own; flag for a near-future sprint after this hardening sprint.
5. **SCHOOL_ADMIN / TEACHER invoice UI — STILL DEFERRED.** Future frontend sprint candidate.
6. **Post/log edit-delete UI — STILL DEFERRED.** Small future frontend sprint.
7. **`formatAmount` / `formatDate` extraction — STILL DEFERRED.** YAGNI rule: extract on third caller. No third caller this sprint (backend-only sprint).

---

**Confirmed backend reality (PM verified during planning — DO NOT modify controller behavior):**

- **`backend/src/controllers/message.controller.ts`** has four exported handlers wired in `backend/src/routes/message.routes.ts`:
  - `POST /api/messages` (TEACHER+PARENT) → `sendMessage`
  - `GET /api/messages/inbox` (TEACHER+PARENT) → `listInbox`
  - `GET /api/messages/with/:userId` (TEACHER+PARENT) → `listConversation`
  - `DELETE /api/messages/:id` (TEACHER+PARENT) → `deleteMessage`
- **All four handlers already use `{ error: '...' }` for domain errors.** Existing strings: `'receiverId is required'`, `'Cannot send message to yourself'`, `'content must be 1-2000 characters'`, `'Recipient not found'` (covers receiver-not-exist AND not-shared-student AND not-TEACHER-PARENT-pair — combined 404 string), `'Conversation not found'` (combined for the same three reasons), `'Cannot list conversation with yourself'`, `'userId is required'`, `'Message not found'` (combined for not-exist AND not-the-sender).
- **404-over-403 is already correctly applied** — `teacherParentShareStudent(...)` failures return 404 with the same body as "not found". Tests must assert that a TEACHER trying to message a PARENT they share no student with gets `404 { error: 'Recipient not found' }`, NOT 403.
- **`deleteMessage` ownership** is sender-only (`msg.senderId !== userId` → 404). Receiver cannot delete. Verify in tests.
- **`backend/src/controllers/invoice.controller.ts`** write-path handlers wired in `backend/src/routes/invoice.routes.ts`:
  - `POST /api/invoices` (SCHOOL_ADMIN only) → `createInvoice` — has a QPay branch (only triggers when school has both `qpayConfig` AND `qpayCallbackSecret`); for the test sprint, set up schools WITHOUT QPay config so the simple no-QPay branch is exercised. The QPay branch is already covered by `qpayCallback.test.ts` end-to-end.
  - `POST /api/invoices/:id/pay` (SCHOOL_ADMIN only) → `markInvoicePaid` — idempotent (already-PAID returns 200 with the existing invoice).
  - `DELETE /api/invoices/:id` (SCHOOL_ADMIN only) → `deleteInvoice` — refuses with `400 { error: 'Cannot delete a paid invoice' }` if `status === 'PAID'`.
- **All three write-path handlers already use `{ error }`** and apply 404-over-403 (cross-tenant SCHOOL_ADMIN gets 404). Tests must assert exact body equality.
- **`createInvoice` validation** rejects: missing `studentId`, non-string `studentId`, missing `amount`, non-numeric `amount`, more-than-2-decimal `amount`, `amount <= 0`, `amount > 99999999.99`. All return `400 { error: 'amount must be a positive number with up to 2 decimals' }` (except missing studentId → `'studentId is required'`).
- **No backend behavior changes this sprint.** If you find a genuine bug while writing tests, document it in the dev report and leave the test asserting current behavior — do not fix without a planning turn.

---

**Current Objective:**

Bring the two largest test-coverage gaps in the backend up to par with every other controller. Today: messaging has zero integration tests despite being live since Sprint 12; invoice write paths (POST/PAY/DELETE) have zero direct tests despite being live since Sprint 13–16. After this sprint, every controller in `backend/src/controllers/` has a dedicated `tests/<feature>.test.ts` file or is explicitly covered by a sibling test file (auth via existing routes test, qpayConfig via schools test — both pre-existing).

End state: two new test files (`messages.test.ts`, `invoiceWrites.test.ts`), zero changes to `backend/src/`, zero changes to `frontend/`. Test count rises from **200 → 246+** (estimate: ~26 messaging tests + ~20 invoice-write tests). All existing tests remain green. `tsc --noEmit` clean both packages.

---

**Pre-flight (read before writing tests):**

- Read `backend/src/controllers/message.controller.ts` end-to-end. Note the `resolvePair` helper rejects same-role pairs (TEACHER↔TEACHER, PARENT↔PARENT) and `teacherParentShareStudent` enforces the shared-student guard.
- Read `backend/src/lib/ownership.ts` to confirm the exact behavior of `teacherParentShareStudent(teacherId, parentId)` — expect it returns `true` only when there exists a `Student` whose `class.teacherId === teacherId` AND `parentId === parentId`.
- Read `backend/src/routes/message.routes.ts` to confirm role gates.
- Read `backend/src/controllers/invoice.controller.ts` lines 10–99 (`createInvoice`), 190–229 (`markInvoicePaid`), 311–341 (`deleteInvoice`).
- Read `backend/src/routes/invoice.routes.ts` to confirm role gates and route order (`/:id/payments` before `/:id` matters; this sprint does not touch routing).
- Read `backend/tests/parentLinks.test.ts` end-to-end as the canonical pattern reference. Mirror its `beforeAll` / `afterAll` shape, its describe-block structure, and its assertion style (exact-body `toEqual` for `{ error }`, `toHaveProperty('message')` for `{ message }`).
- Read `backend/tests/studentLogs.test.ts` for an example with multi-class/multi-parent fixture setup — the messaging test will need a similar fan-out (one shared-student TEACHER↔PARENT pair, plus an unrelated TEACHER and an unrelated PARENT to test the 404 guards).
- Read `backend/tests/invoicesListByRole.test.ts` for the invoice test pattern (suffix prefix already used: `invlist`; this sprint use `invwr` for invoice writes and `msg` for messaging to keep email collisions impossible across parallel runs).
- Read `backend/tests/helpers/users.ts` and `backend/tests/helpers/index.ts` to confirm exports and the `TestUser` shape. Do NOT add anything to the helpers this sprint.

---

### Task 1 — `backend/tests/messages.test.ts` (new) (P1, M)

**File (new):** `backend/tests/messages.test.ts`

Suffix prefix: `msg`. Mirror `parentLinks.test.ts` shape exactly.

**Fixture setup in `beforeAll`:**

- Five users:
  - `teacher` (TEACHER) — assigned to `testClass`, parent of student is `parent`
  - `parent` (PARENT) — parent of `testStudent`, in `testClass`
  - `otherTeacher` (TEACHER) — assigned to `otherClass`; shares NO student with `parent`
  - `otherParent` (PARENT) — parent of `otherStudent` in `otherClass`; shares NO student with `teacher`
  - `schoolAdmin` (SCHOOL_ADMIN) — for the 403-not-allowed-role tests
- One school owned by `schoolAdmin`.
- Two classes: `testClass` (teacherId = teacher.id) and `otherClass` (teacherId = otherTeacher.id).
- Two students: `testStudent` (classId = testClass.id, parentId = parent.id), `otherStudent` (classId = otherClass.id, parentId = otherParent.id).

**`afterAll` teardown (reverse FK order):**
1. `prisma.message.deleteMany({ where: { OR: [{ senderId: { in: allUserIds } }, { receiverId: { in: allUserIds } }] } })`
2. `prisma.student.deleteMany({ where: { id: { in: [testStudent.id, otherStudent.id] } } })`
3. `prisma.class.deleteMany({ where: { id: { in: [testClass.id, otherClass.id] } } })`
4. `prisma.school.deleteMany({ where: { id: testSchoolId } })`
5. `deleteTestUsers([...allUserIds])`
6. `await prisma.$disconnect()`

**Required test cases (split into 4 describe blocks):**

`describe('POST /api/messages')` — at least 9 tests:
1. `401` when no auth header (assert body `toHaveProperty('message')`).
2. `403` when caller is SCHOOL_ADMIN (rbac gate).
3. `400 { error: 'receiverId is required' }` when body missing receiverId.
4. `400 { error: 'receiverId is required' }` when receiverId is a number (not a string).
5. `400 { error: 'Cannot send message to yourself' }` when receiverId === senderId.
6. `400 { error: 'content must be 1-2000 characters' }` when content is empty string.
7. `400 { error: 'content must be 1-2000 characters' }` when content is whitespace only.
8. `400 { error: 'content must be 1-2000 characters' }` when content is 2001 chars.
9. `404 { error: 'Recipient not found' }` when receiverId does not exist (use a uuid-shaped string `'00000000-0000-0000-0000-000000000001'`).
10. `404 { error: 'Recipient not found' }` when TEACHER tries to message another TEACHER (same-role pair).
11. `404 { error: 'Recipient not found' }` when PARENT tries to message another PARENT (same-role pair).
12. `404 { error: 'Recipient not found' }` when teacher tries to message otherParent (no shared student) — the **404-over-403 lock** for messaging.
13. `404 { error: 'Recipient not found' }` when otherTeacher tries to message parent (other direction of the same guard).
14. `201` when teacher messages parent (happy path) — assert response body shape: `{ message: { id, content, senderId, receiverId, createdAt, updatedAt } }`. Assert `content` is the trimmed input. Capture the message id into a module-level `let createdMessageIdByTeacher: string` for reuse in DELETE tests.
15. `201` when parent messages teacher (reverse direction). Capture id into `createdMessageIdByParent`.

`describe('GET /api/messages/inbox')` — at least 4 tests:
16. `401` when no auth header.
17. `403` when caller is SUPER_ADMIN... wait, SUPER_ADMIN is not in `createTestUser` typings as gateable here — skip and instead test SCHOOL_ADMIN gets 403.
18. `200` for parent — returns array including both messages from test 14 and test 15. Assert `messages.length >= 2` and assert order is `createdAt desc`.
19. `200` for teacher — same (both messages between them visible from teacher's side).
20. `200` for otherTeacher — returns empty array (`messages: []`) since otherTeacher has sent/received nothing.

`describe('GET /api/messages/with/:userId')` — at least 6 tests:
21. `401` when no auth header.
22. `403` when caller is SCHOOL_ADMIN.
23. `400 { error: 'Cannot list conversation with yourself' }` when userId === self.
24. `404 { error: 'Conversation not found' }` when userId does not exist.
25. `404 { error: 'Conversation not found' }` when teacher requests conversation with otherParent (no shared student).
26. `404 { error: 'Conversation not found' }` when teacher requests conversation with another TEACHER (same-role).
27. `200` when teacher requests conversation with parent — assert `messages` is an array, contains both message ids from tests 14 and 15, and is ordered `createdAt asc` (note: inbox is desc, conversation is asc).

`describe('DELETE /api/messages/:id')` — at least 5 tests:
28. `401` when no auth header.
29. `403` when caller is SCHOOL_ADMIN.
30. `404 { error: 'Message not found' }` for a uuid that does not exist.
31. `404 { error: 'Message not found' }` when parent tries to delete `createdMessageIdByTeacher` (parent is the receiver, not sender — 404-over-403 lock).
32. `204` (empty body) when teacher deletes `createdMessageIdByTeacher`. Then `prisma.message.findUnique({ where: { id: createdMessageIdByTeacher } })` returns `null`.

**Total target: ~26 tests in this file.**

**Acceptance criteria for Task 1:**
- File exists at `backend/tests/messages.test.ts`.
- Uses `makeSuiteSuffix()` once, `createTestUser({ label, suffix, role })` per user.
- Suffix prefix `msg` on every label (`msg-teacher`, `msg-parent`, etc.) to avoid collision with other test files.
- Reverse-FK `afterAll` teardown ending with `await prisma.$disconnect()`.
- All assertions use exact `toEqual({ error: '...' })` for domain errors and `toHaveProperty('message')` for auth-401.
- No mocks. No stubs. Real DB hits via the existing `prisma` import.
- No new test helpers added; do not edit `tests/helpers/`.
- File runs green standalone: `npx vitest run tests/messages.test.ts` → all pass.

---

### Task 2 — `backend/tests/invoiceWrites.test.ts` (new) (P1, M)

**File (new):** `backend/tests/invoiceWrites.test.ts`

Suffix prefix: `invwr`. Covers the three invoice handlers with no current direct test coverage.

**Fixture setup in `beforeAll`:**

- Four users: `schoolAdmin` (SCHOOL_ADMIN), `otherSchoolAdmin` (SCHOOL_ADMIN, owns the second school), `teacher` (TEACHER), `parent` (PARENT).
- Two schools: `testSchool` (superAdminId = schoolAdmin.id, NO qpayConfig, NO qpayCallbackSecret) and `otherSchool` (superAdminId = otherSchoolAdmin.id, also no QPay config). Leaving QPay config null forces `createInvoice` down the simple no-QPay branch.
- One class in each school (teacherId = teacher.id in `testClass`).
- One student in each school: `testStudent` (in testSchool, parentId = parent.id) and `otherStudent` (in otherSchool, parentId null is fine).

**`afterAll` teardown:**
1. `prisma.payment.deleteMany({ where: { invoice: { studentId: { in: [testStudent.id, otherStudent.id] } } } })`
2. `prisma.invoice.deleteMany({ where: { studentId: { in: [testStudent.id, otherStudent.id] } } })`
3. `prisma.student.deleteMany({ where: { id: { in: [testStudent.id, otherStudent.id] } } })`
4. `prisma.class.deleteMany({ where: { id: { in: [testClass.id, otherClass.id] } } })`
5. `prisma.school.deleteMany({ where: { id: { in: [testSchool.id, otherSchool.id] } } })`
6. `deleteTestUsers([...allUserIds])`
7. `await prisma.$disconnect()`

**Required test cases (split into 3 describe blocks):**

`describe('POST /api/invoices')` — at least 10 tests:
1. `401` when no auth header.
2. `403` when caller is TEACHER.
3. `403` when caller is PARENT.
4. `400 { error: 'studentId is required' }` when studentId missing.
5. `400 { error: 'studentId is required' }` when studentId is a number.
6. `400 { error: 'amount must be a positive number with up to 2 decimals' }` when amount missing.
7. `400 { error: 'amount must be a positive number with up to 2 decimals' }` when amount = `'12.345'` (3 decimals).
8. `400 { error: 'amount must be a positive number with up to 2 decimals' }` when amount = `0`.
9. `400 { error: 'amount must be a positive number with up to 2 decimals' }` when amount = `-5`.
10. `400 { error: 'amount must be a positive number with up to 2 decimals' }` when amount = `'100000000'` (exceeds `99999999.99`).
11. `404 { error: 'Student not found' }` when studentId does not exist.
12. `404 { error: 'Student not found' }` when otherSchoolAdmin tries to create invoice for testStudent (cross-tenant 404-over-403).
13. `201` happy-path SCHOOL_ADMIN creates invoice for own student. Assert response shape: `{ invoice: { id, amount, status: 'PENDING', qpayInvoiceId: null, studentId, createdAt, updatedAt } }`. Assert `amount` is a string (Prisma Decimal serialization). Capture into `let pendingInvoiceId: string` for the pay/delete tests below.
14. Create a SECOND invoice the same way and capture into `let secondPendingInvoiceId: string` (used by the DELETE PAID-fail test below — actually we'll mark this one PAID first via the pay test, then attempt delete).

`describe('POST /api/invoices/:id/pay')` — at least 6 tests:
15. `401` when no auth header.
16. `403` when caller is TEACHER.
17. `403` when caller is PARENT.
18. `404 { error: 'Invoice not found' }` for a uuid that does not exist.
19. `404 { error: 'Invoice not found' }` when otherSchoolAdmin tries to mark testSchool's invoice paid (cross-tenant).
20. `200` when schoolAdmin marks `pendingInvoiceId` paid. Assert `invoice.status === 'PAID'`. Then `prisma.invoice.findUnique` confirms persisted status.
21. `200` (idempotent) when schoolAdmin marks the same `pendingInvoiceId` paid AGAIN — body still has `status: 'PAID'`, no error.
22. (Use `secondPendingInvoiceId` in the DELETE block.) Mark `secondPendingInvoiceId` paid here as part of test 21's setup OR via direct `prisma.invoice.update` in the DELETE describe's `beforeAll`-like setup — whichever feels cleaner, but document the choice in a comment.

`describe('DELETE /api/invoices/:id')` — at least 5 tests:
23. `401` when no auth header.
24. `403` when caller is TEACHER.
25. `403` when caller is PARENT.
26. `404 { error: 'Invoice not found' }` for a uuid that does not exist.
27. `404 { error: 'Invoice not found' }` when otherSchoolAdmin tries to delete a testSchool invoice. Create a fresh PENDING invoice via `prisma.invoice.create` for this test so we don't burn the captured ids.
28. `400 { error: 'Cannot delete a paid invoice' }` when schoolAdmin tries to delete `pendingInvoiceId` (now PAID after test 20).
29. `204` (empty body) when schoolAdmin deletes a fresh PENDING invoice (create it inline via `prisma.invoice.create`). Then `prisma.invoice.findUnique` returns `null`.

**Total target: ~22 tests in this file.**

**Acceptance criteria for Task 2:**
- File exists at `backend/tests/invoiceWrites.test.ts`.
- Suffix prefix `invwr` on every label.
- Schools created with explicit `qpayConfig: undefined, qpayCallbackSecret: null` (or just omit those fields — they default to null) so `createInvoice` skips the QPay branch. Do NOT mock the QPay client.
- All assertions use exact `toEqual({ error: '...' })` for domain errors.
- Reverse-FK `afterAll` teardown including `prisma.payment.deleteMany` first (in case the QPay path were ever exercised — defensive).
- File runs green standalone: `npx vitest run tests/invoiceWrites.test.ts` → all pass.

---

### Task 3 — Verify (P1, S)

Run from `backend/`:

1. `npx tsc --noEmit` → exit 0.
2. `npx vitest run` → **all tests pass, total >= 246** (200 prior + ~26 messaging + ~20 invoice-write; if you wrote slightly more or fewer, the floor is 246, the realistic ceiling is ~252).
3. `npx vitest run tests/messages.test.ts` → all messaging tests pass standalone.
4. `npx vitest run tests/invoiceWrites.test.ts` → all invoice-write tests pass standalone.

Run from `frontend/`:

1. `npx tsc --noEmit` → exit 0 (no frontend changes; pure no-op pass).
2. `npm run build` → success, **route count = 21 (unchanged)**.

**No manual smoke test this sprint** — backend test sprints are self-verifying.

---

**Acceptance Criteria (sprint-level):**

- `backend/tests/messages.test.ts` exists with ~26 tests across 4 describe blocks covering POST/inbox/conversation/DELETE.
- `backend/tests/invoiceWrites.test.ts` exists with ~20 tests across 3 describe blocks covering POST/pay/DELETE.
- `npx vitest run` from `backend/` → green, **total test count >= 246** (was 200; +~46 minimum).
- `npx tsc --noEmit` from `backend/` → exit 0.
- `npx tsc --noEmit` from `frontend/` → exit 0.
- `npm run build` from `frontend/` → success, **route count = 21 (unchanged)**.
- Zero changes to: `backend/src/`, `backend/tests/helpers/`, `frontend/`.
- Zero new npm dependencies.
- Zero mocks/stubs in the new test files.
- Every existing test file remains green and untouched.

---

**Out of Scope (do not drift):**

- **Editing controllers.** Even if you spot a missing edge case (e.g. a `content === null` branch you wish were stricter), do not modify `src/`. Document the gap in the dev report; PM will scope a fix sprint.
- **Editing routes.** Do not change role gates on `/api/messages/*` or `/api/invoices/*`.
- **Adding test helpers.** No new exports in `tests/helpers/index.ts`. The existing `createTestUser` + `makeSuiteSuffix` + `deleteTestUsers` are sufficient.
- **Backfilling auth.controller / qpayConfig.controller tests.** Auth flow is exercised across every existing test file (every authenticated request mints a JWT and runs through `authenticate`); qpayConfig is covered by `schools.test.ts` and `qpayCallback.test.ts` indirectly. Both controllers are out of scope.
- **`payment.controller.ts`.** Does not exist. Stop looking for it.
- **QPay branch of `createInvoice`.** Already covered end-to-end by `qpayCallback.test.ts` (Sprint 15). Do not write QPay-stub-client tests this sprint.
- **Frontend changes of any kind.** Pure backend test sprint.
- **Test-file refactors.** Do not "improve" existing test files. New files only.
- **Pagination/`limit`/`offset` exhaustive coverage on inbox/conversation.** A single test asserting the default returns the inserted messages in the correct order is enough. Don't write `limit=1, offset=1, limit=101` permutations — that's not the gap.
- **PARENT pay flow / messaging frontend / SCHOOL_ADMIN+TEACHER invoice UI.** All deferred to future sprints.
- **Format-helper extraction (`formatAmount`/`formatDate`).** Two callers; YAGNI says wait.

---

**Smoke Test Plan:**

| Command (from indicated dir) | Expected |
|---|---|
| `npx tsc --noEmit` (from `backend/`) | Exit 0 |
| `npx vitest run` (from `backend/`) | Green; **total >= 246** (200 prior + ~46 new); 13 test files (was 11, +`messages.test.ts`, +`invoiceWrites.test.ts`) |
| `npx vitest run tests/messages.test.ts` (from `backend/`) | All messaging tests green standalone |
| `npx vitest run tests/invoiceWrites.test.ts` (from `backend/`) | All invoice-write tests green standalone |
| `npx tsc --noEmit` (from `frontend/`) | Exit 0 |
| `npm run build` (from `frontend/`) | Success, **21 routes (unchanged)** |
| Manual: read `backend/tests/messages.test.ts` | 4 describes, ~26 tests, suffix prefix `msg`, reverse-FK teardown ending in `prisma.$disconnect()` |
| Manual: read `backend/tests/invoiceWrites.test.ts` | 3 describes, ~20 tests, suffix prefix `invwr`, schools created with no QPay config |

---

**Risks & Notes for Dev:**

- **Combined-error 404 strings are load-bearing — do NOT relax the assertions.** If `sendMessage` is asked to message a non-existent user vs. a same-role user vs. a no-shared-student user, all three return `404 { error: 'Recipient not found' }`. Test all three and assert exact body equality with `.toEqual({ error: 'Recipient not found' })`. The combined string is the security surface; if a test accidentally accepts a different string, an existence-leak regression could slip in unnoticed. Same applies to `'Conversation not found'`, `'Message not found'`, `'Invoice not found'`, `'Student not found'`.
- **`createInvoice` no-QPay branch trigger.** When `qpayConfig` is null OR `qpayCallbackSecret` is null, `parseQPayConfig` returns null and the controller falls through to the simple `res.status(201).json({ invoice })` branch. Schools created with `prisma.school.create({ data: { name, superAdminId } })` (no QPay fields) hit this branch deterministically. Verify by reading `invoice.controller.ts:71–98`.
- **`amount` is a Prisma `Decimal` — serialization quirks.** When you assert response body, `amount` will be a JSON string (e.g. `"500.00"`), NOT a number. Use `expect(res.body.invoice.amount).toBe('500.00')` not `toBe(500)`. The sprint 30 dev report noted this gotcha for the frontend; same gotcha for backend tests.
- **`makeSuiteSuffix()` once per file.** Calling it twice in the same file generates two unrelated suffixes and breaks the cleanup contract. Mirror `parentLinks.test.ts:7`.
- **Suffix label collisions.** `msg-teacher` and `invwr-teacher` are both safe because the suffix per file is unique. Do NOT use `teacher` alone as the label — emails would collide across parallel test files.
- **`teacherParentShareStudent` semantics.** It checks `Student.class.teacherId === teacherId AND Student.parentId === parentId`. The `testStudent` fixture must set `parentId: parent.id` AND `class.teacherId: teacher.id` to make the happy-path test pass. The `otherStudent` fixture must set neither so the negative tests fire correctly.
- **`deleteMessage` uses sender ownership.** The receiver gets 404-over-403 even though the row exists and is "their" inbox row. Do NOT change the controller. Test that this is the behavior.
- **`markInvoicePaid` is idempotent.** Calling it on an already-PAID invoice returns `200` with the existing invoice body, NOT a 4xx. Test 21 asserts this. Read `invoice.controller.ts:213–220` if uncertain.
- **`deleteInvoice` blocks PAID.** Returns `400 { error: 'Cannot delete a paid invoice' }`. This is intentional (audit trail). Test 28 asserts it.
- **Reverse-FK teardown order matters.** Payments depend on Invoices, Invoices on Students, Students on Classes, Classes on Schools, Schools on Users. Delete in reverse. The invoiceWrites test must delete payments first (defensively, even though we expect zero payments in the no-QPay test path).
- **No mocks.** This codebase has a "real DB hits in tests" rule (per the user's saved feedback in PM memory). Don't import `vi.mock` or stub Prisma. The QPay client could be tempting to stub for `createInvoice` — don't. Sidestep by configuring the schools with no QPay credentials.
- **Test isolation.** Each describe block can share fixture state created in `beforeAll`. Ordering within a file is deterministic in vitest; tests that capture ids (like `pendingInvoiceId`) depend on test 13/14 running before tests 20/21/28. This is fine — vitest runs tests in declaration order within a file by default. Do NOT refactor into per-test fresh fixtures unless a test genuinely needs isolation.
- **Standalone test runs as a debugging aid.** If a test fails, run that file alone (`npx vitest run tests/messages.test.ts`) before assuming a cross-file collision. The suffix scheme prevents collisions, but standalone runs isolate the suspect.
- **`prisma.$disconnect()` in `afterAll` is required.** Without it, vitest can hang on shutdown when many test files run together. Every existing test file does this; new files must too.
- **No `console.log`s left in committed test code.** Lint will not flag them in tests, but they pollute CI output.
- **The Sprint 30 lint convention (`reloadTick` instead of synchronous setState in effects)** is frontend-only and does not apply this sprint.


---

## SECTION 3: CURRENT SPRINT STATUS (Dev → PM)


**Sprint 31 PM Handoff (PM, 2026-04-29)**

Sprint 30 dev report has been archived to `sprint-history.md`. Sprint 31 plan is in Section 2 above — read it end-to-end before writing any test code.

**Decisions made for you (do not relitigate):**
- Two new test files only: `backend/tests/messages.test.ts` and `backend/tests/invoiceWrites.test.ts`. No other files touched.
- `payment.controller.ts` does not exist; do not look for it. Payment data flows through `invoice.controller.ts:listInvoicePayments` (already covered by `invoicePayments.test.ts`) and `qpayCallback.controller.ts` (covered by `qpayCallback.test.ts`).
- The QPay branch of `createInvoice` is out of scope. Configure schools without QPay credentials so the no-QPay branch runs deterministically. Do not stub the QPay client.
- Combined-error 404 strings (`Recipient not found`, `Conversation not found`, `Message not found`, `Invoice not found`, `Student not found`) are the security surface — assert exact body equality with `toEqual({ error: '...'  })`, never partial matches.
- Suffix prefixes locked: `msg` for messaging file, `invwr` for invoice writes file. Do not collide with existing prefixes (`plc`, `slog`, `invlist`, `inv`, `cls`, `stu`, `sch`, `up`, `qp`).
- Test count floor is 246 (200 prior + 46 new minimum). The plan suggests ~26 + ~22 = ~48; landing at 246–252 is the green band.
- No frontend changes, no controller changes, no helper changes, no route changes, no new dependencies.

**If you find a real bug in a controller while writing tests:** document it in your dev report, write the test asserting *current* behavior so the suite stays green, and flag it as an open question. Do not fix the bug this sprint.

**No mid-sprint check-in needed.** The plan is self-contained. Next planning turn happens after you replace this handoff with your dev report.
