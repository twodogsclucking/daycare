# Daycare.mn — Sprint History Archive

Reports older than the current sprint are moved here to keep the Unified Project State file lean. The PM reads this file only when explicit historical context is needed — not on every planning turn.

---

## Sprint 36 — File Upload Frontend Wiring (Posts + Logs) (Complete)

**Status:** COMPLETE — `frontend tsc --noEmit` clean; `next build` 25 routes (unchanged); `npm run lint` 4 warnings / 0 errors (3 new `@next/next/no-img-element` warnings in `FilePicker.tsx` / `PostList.tsx` / `LogList.tsx` are intentional per sprint plan §2 to avoid registering `stub-storage.local` in `next.config.ts`; 1 pre-existing on the invoice page). Backend tests not verified (Docker Desktop not running locally) — but no backend files were modified, so no regression risk.

**Files created/modified:**
- `frontend/src/lib/upload.ts` (NEW) — `uploadFile(file, token)` validates type/size, calls `/uploads/presign`, stub-aware skip of the actual PUT when URL starts with `https://stub-storage.local/`, then `/uploads/:id/complete`. Returns `{ uploadId, publicUrl }`.
- `frontend/src/components/FilePicker.tsx` (NEW) — `{ token, onUploaded, disabled?, label? }` props; `accept="image/jpeg,image/png,image/webp,application/pdf"`; spinner during upload; `<img>` thumbnail for image MIME types, filename for PDF.
- `frontend/src/app/classes/[id]/page.tsx` (MODIFIED) — added `postImageUrl` state + `<FilePicker>` between textarea and Publish; `handleSubmitPost` spreads `imageUrl` conditionally; clears on success.
- `frontend/src/app/students/[id]/page.tsx` (MODIFIED) — added `logPhotoUrl` state + `<FilePicker label="Attach photo (optional)">` between textarea and Save; `handleSubmitLog` spreads `photoUrl` conditionally; clears on success.
- `frontend/src/components/PostList.tsx` (MODIFIED) — renders `<img>` after content `<p>` when `post.imageUrl` is non-null.
- `frontend/src/components/LogList.tsx` (MODIFIED) — renders `<img>` after content `<p>` when `log.photoUrl` is non-null.

**Implementation notes:**
- Stub-aware PUT short-circuit (skipping `fetch` when URL host is `stub-storage.local`) is now the load-bearing pattern for any future uploader UI — the host is not resolvable and attempting the PUT surfaces a confusing `TypeError: fetch failed`.
- No controller, route, storage service, `next.config.ts`, `ROLE_NAV`, or `RoleGate` changes.

**Open questions for PM (resolved in Sprint 37 plan):**
1. `@next/next/no-img-element` warnings — keep as-is; full fix batched into the future Real Storage Client (R2/S3) sprint along with `images.remotePatterns` registration.
2. Backend-test verification when Docker is down — acceptable for frontend-only sprints; sprints touching backend require Docker up.

---

## Sprint 35 — SCHOOL_ADMIN QPay Config UI + Backend Test Coverage (Complete)

**Status:** COMPLETE — `tsc --noEmit` clean (backend + frontend); `npx vitest run` → **288/288 tests across 15 files**; `npm run lint` → exit 0 (1 pre-existing `no-img-element` warning from Sprint 34); `npm run build` → success, **25 user-facing routes** (+1 `/settings/qpay`). Note: build shows 25 routes; the running total in Section 1.6 had a 1-off error starting from Sprint 33 (counted 22→23 for +2 new routes; should have been 24). The build count is authoritative.

**Files created/modified:**
- `backend/tests/qpayConfig.test.ts` (NEW) — 16 tests, 3 describes, prefix `qpcfg`. Covers GET auth (401/403/404), GET unconfigured, PUT 400 validation branches, PUT 404 cross-tenant, first-PUT callbackSecret (64-char hex), second-PUT callbackSecret null, GET after PUT, CLEAR 404 cross-tenant, CLEAR success, GET after CLEAR, PUT after CLEAR (secret regenerated).
- `frontend/src/lib/api.ts` (MODIFIED) — added `put<T>` (mirrors `post`).
- `frontend/src/app/settings/qpay/page.tsx` (NEW) — `RoleGate ["SCHOOL_ADMIN"]`, `useMySchool()` for schoolId, 3-field form (`react-hook-form + zodResolver`), amber one-time callback-secret reveal Card, Clear button gated on `config?.configured` with `window.confirm`.
- `frontend/src/app/dashboard/page.tsx` (MODIFIED) — `ROLE_NAV.SCHOOL_ADMIN` extended with `{ href: "/settings/qpay", label: "QPay settings", icon: "⚙️" }`.

**Implementation notes:**
- `api.put` was missing from `lib/api.ts` — added as 6-line block between `post` and `patch`.
- Controller returns `callbackSecret: null` (not absent) on second PUT — assertion is `expect(...).toBeNull()`, NOT `not.toHaveProperty`.
- Avoided `react-hooks/set-state-in-effect` by initialising `configLoading = true`, only calling `setConfigLoading(false)` inside `.finally()`.

**Open questions for PM:** None.

---

## Sprint 34 — PARENT QPay Pay Flow (Complete)

**Status:** COMPLETE — `tsc` + `lint` + `build` clean; **272/272 backend tests** across 14 files; **23 routes** (unchanged; +0 new routes).

**Files created/modified:**
- `backend/src/controllers/invoice.controller.ts` (MODIFIED) — added `getInvoiceQr` export (after `markInvoicePaid`); PARENT+SCHOOL_ADMIN ownership check, 404-combined, 400 for PAID/no-config, 502 on QPay throw, persists `qpayInvoiceId` on first call only (no update when already set).
- `backend/src/routes/invoice.routes.ts` (MODIFIED) — added `router.post('/:id/qr', authorizeRoles(['PARENT', 'SCHOOL_ADMIN']), getInvoiceQr)` between `/:id/pay` and `DELETE /:id`.
- `backend/tests/invoiceQr.test.ts` (NEW) — 11 tests, 4 describes, prefix `invqr`. 6 users (including a separate `school3Admin` due to `School.superAdminId` unique constraint), 3 schools, 5 invoices. Tests: happy paths (PARENT+SCHOOL_ADMIN get QR, second call idempotent), 404 combined-error cases, 400 cases (paid/no-config/no-secret), 401 unauthenticated.
- `frontend/src/app/invoices/[id]/page.tsx` (REWRITTEN) — additive "Pay with QPay" Card for PARENT+PENDING; QR image via `<img>` (data: URI), qrText + Copy button, Refresh status button, 5s auto-poll capped at 60 iterations; `isRefreshingStatus` cleared inside invoice fetch `.then()` to comply with `react-hooks/set-state-in-effect`.

**Implementation note:** `School.superAdminId` has a unique constraint (one school per admin user). The no-callback-secret test school needed a dedicated `school3Admin` user. Now project-canon.

---

## Sprint 33 — Messaging Frontend (Complete)

**Status:** COMPLETE — `tsc` + `lint` + `build` clean; **261/261 backend tests** across 13 files (unchanged); **23 routes** (was 21; +`/messages` and `/messages/[userId]`). Note: the running Section 1.6 total showed 23 but the build count had a 1-off; Sprint 35 corrected this to 25 (accurate).

**Files created/modified:**
- `frontend/src/components/MessageList.tsx` (NEW) — presentational component; `MessageItem` interface; self-bubbles right-aligned, other-bubbles left; optional `onDelete` prop.
- `frontend/src/app/messages/page.tsx` (NEW) — TEACHER+PARENT inbox; `GET /messages/inbox`; grouped by counterparty using Map (desc insertion order → newest first); "You: " prefix on self-last-message.
- `frontend/src/app/messages/[userId]/page.tsx` (NEW) — conversation thread; `use(params)` unwrap; scroll-to-bottom ref; native `<form onSubmit>` send; char counter > 1900.
- `frontend/src/app/dashboard/page.tsx` (MODIFIED) — "💬 Messages" added to both TEACHER and PARENT ROLE_NAV.
- `frontend/src/app/students/[id]/page.tsx` (MODIFIED) — "Parent" Card (TEACHER-only); "Message parent" link or "No parent linked" text.
- `frontend/src/app/children/[id]/page.tsx` (MODIFIED) — "Message teacher" button conditional on `student.class.teacherId !== null`.

---

## Sprint 32 — SCHOOL_ADMIN Invoice UI (Complete)

**Status:** COMPLETE — `tsc` + `lint` + `build` clean; 261/261 backend tests green; **22 routes** (was 21; +`/invoices/new`; `/invoices` and `/invoices/[id]` widened in place).

**Files created/modified:**
- `frontend/src/lib/format.ts` (NEW) — `formatAmount(raw)` shared helper
- `frontend/src/lib/api.ts` (MODIFIED) — 204 empty-body bug fixed (`res.text()` + conditional JSON parse; `api.delete` now safe for any endpoint)
- `frontend/src/components/InvoiceList.tsx` (MODIFIED) — removed local `formatAmount`, imports from `@/lib/format`
- `frontend/src/app/invoices/[id]/page.tsx` (REWRITTEN) — SCHOOL_ADMIN actions (Mark as Paid / Delete) + `reloadTick` refresh pattern
- `frontend/src/app/invoices/page.tsx` (REWRITTEN) — SCHOOL_ADMIN status filter pills, "+ New invoice" CTA, role-aware empty state; RoleGate widened to `["PARENT", "SCHOOL_ADMIN"]`
- `frontend/src/app/invoices/new/page.tsx` (NEW) — create invoice form; Zod + react-hook-form; `studentsRetryTick` pattern; prefill from `?studentId=`
- `frontend/src/app/students/[id]/page.tsx` (MODIFIED) — SCHOOL_ADMIN "Invoices" card with View/New buttons
- `frontend/src/app/dashboard/page.tsx` (MODIFIED) — "💳 Invoices" added to SCHOOL_ADMIN ROLE_NAV

**Notable:** Discovered and fixed `api.ts` 204 empty-body bug as a side effect — affects all DELETE endpoints retroactively.

---

## Sprint 25 — Parent-Link-Code Workflow: Backend Hardening + UI Slice (Complete)

**Status:** COMPLETE — all acceptance gates passed. Backend: `tsc --noEmit` clean; `npx vitest run` → **123 passed, 9 files, 0 failed, 0 skipped**. Frontend: `tsc` clean, `lint` clean, `build` clean (**15 routes**).

### Task 1 — Backend route widening + `createLinkCode` hardening

`backend/src/routes/parentLink.routes.ts`:
- `authorizeRoles(['TEACHER'])` → `authorizeRoles(['SCHOOL_ADMIN', 'TEACHER'])` on the generate route. One-line change. Redeem route untouched.

`backend/src/controllers/parentLink.controller.ts`:
- Import widened: `userTeachesStudent, userAdminsStudentSchool` (was `userTeachesStudent` only)
- Edit #1: `400 { message: 'studentId is required...' }` → `{ error }`
- Edit #2: `404 { message: 'Student not found' }` (true not-found) → `{ error }`
- Edit #3: Ownership check replaced — old `if (!userTeachesStudent) { 403 }` → new dual-branch `ownsAsTeacher || ownsAsAdmin` with `404 { error: 'Student not found' }` on failure (404-over-403 lock)
- Edit #4: `409 { message: 'Student is already linked...' }` → `{ error }`
- `redeemLinkCode` body byte-for-byte unchanged

`grep -n "message:" parentLink.controller.ts` → exactly 1 match (the `redeemLinkCode` 400 carve-out).

### Task 2 — `backend/tests/parentLinks.test.ts` (new)

16 tests across 2 describe blocks:
- `POST /api/parent-links/generate` — 9 tests (401, 403-PARENT, 400-missing, 400-not-string, 404-nonexistent, 404-other-admin 404-over-403, 404-other-teacher 404-over-403, 201-SCHOOL_ADMIN, 201-TEACHER + captures `teacherGeneratedCode`)
- `POST /api/parent-links/redeem` — 7 tests (401, 403-SCHOOL_ADMIN, 400-missing-code `{ message }` carve-out, 404-unknown-code, 404-expired-code, 200-PARENT-happy-path + prisma verify, 409-generate-after-linked)

5 users + 1 school + 1 class (with `teacherId: teacher.id`) + 1 student created via direct `prisma.*` in `beforeAll`. Reverse-FK teardown in `afterAll`.

### Task 3 — Student detail page extended

`frontend/src/app/students/[id]/page.tsx`:
- `GeneratedLinkCode` interface added above component
- `minutesUntil(iso)` helper added above component
- `generatedCode` and `isGenerating` state added
- `handleGenerateCode` async handler added
- Existing four-row definition-list Card unchanged; second "Parent link code" Card appended with `mt-6`
- Three-state render: already-linked muted note / unlinked generate button / generated code display (`font-mono text-3xl font-bold tracking-widest`) with expiry in minutes and "Generate again" outline button
- `RoleGate allow={["SCHOOL_ADMIN"]}` unchanged — TEACHER NOT added this sprint

### Task 4 — `/redeem` page (new)

`frontend/src/app/redeem/page.tsx`:
- `<RoleGate allow={["PARENT"]}>`
- Single-field `react-hook-form` + `zodResolver` form (`code`, 8-char, alphabet `/^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]+$/i`)
- Code trimmed and uppercased before POST to `/parent-links/redeem`
- Success state: form replaced by confirmation Card showing student ID in mono + back-to-dashboard link
- Error: toast with backend message; form stays for retry
- Header strip: `← Dashboard`

### Task 5 — Dashboard PARENT nav

`frontend/src/app/dashboard/page.tsx`: `ROLE_NAV.PARENT` changed from `[]` to `[{ href: "/redeem", label: "Link to a student", icon: "🔑" }]`. All other entries unchanged.

### Open Questions for Sprint 26

1. **TEACHER frontend slice** — TEACHER now has full backend access for generate (after Sprint 25 widening). Realistic Sprint 26 shape: TEACHER dashboard nav + "My students" list view (`GET /api/students` already filters by `class.teacherId === userId`).
2. **PARENT children-list view** — PARENT can now be linked. Next step: `/children` page listing their linked students + wiring student name into the redeem success screen.
3. **Copy-to-clipboard on generated link code** — quick win, deferred from Sprint 25.
4. **`updateStudent` destination-class 403 test** — low priority.
5. **TEACHER PATCH happy-path coverage for `classes.test.ts`** — deferred until TEACHER frontend lands.

---

## Sprint 14 — QPay Integration Scaffolding (Complete)

**Status:** Complete. All 33 smoke tests green. Zero `tsc` errors.

**Delivered:**
- Migration `add_school_qpay_callback_secret`: `School.qpayCallbackSecret String?` added.
- `backend/src/types/qpay.ts`: Full QPay type surface (`QPayConfig`, `QPayCreateInvoiceArgs`, `QPayCreateInvoiceResult`, `QPayCallbackPayload`, `QPayClient` interface).
- `backend/src/lib/qpayConfig.ts`: `parseQPayConfig(raw: unknown): QPayConfig | null` pure validator.
- `backend/src/services/qpayClient.ts`: `QPayStubClient` + `QPayRealClient` (stub that throws) + `getQPayClient()` factory. First file in `services/` layer.
- `backend/src/controllers/qpayConfig.controller.ts`: `getQPayConfig`, `setQPayConfig`, `clearQPayConfig` — SCHOOL_ADMIN only. Generates `qpayCallbackSecret` on first PUT, returns it once (write-only thereafter). Clears both fields atomically. Uses `Prisma.DbNull` for nullable JSON clear.
- `backend/src/controllers/qpayCallback.controller.ts`: `handleQPayCallback` — no `authenticate`, HMAC-verified via `crypto.timingSafeEqual`, opaque `200 { ok: true }` on all paths, 7 diagnostic log codes.
- `backend/src/controllers/invoice.controller.ts`: `createInvoice` extended with QPay branch — single query for ownership + school QPay data + student name; graceful degrade on QPay failure.
- `backend/src/routes/school.routes.ts`: 3 new qpay-config routes co-located.
- `backend/src/routes/qpayCallback.routes.ts`: new, no `authenticate`.
- `backend/src/index.ts`: `/api/qpay` mounted.

**Notable fix:** `qpayConfig: null` fails Prisma's `NullableJsonNullValueInput` type — must use `Prisma.DbNull`.

**Flagged for Sprint 15:**
1. Raw-body HMAC: callback currently signs `JSON.stringify(req.body)` — real QPay signs raw bytes.
2. `QPayRealClient.createInvoice` throws — needs real implementation when sandbox credentials arrive.
3. `QPAY_CALLBACK_URL` defaults to invalid URL — needs tunnel/staging when credentials arrive.

---

## Sprint 13 — Invoice CRUD (Complete)

**Status:** Complete. All acceptance criteria met. Zero `tsc` errors.

**Delivered:**
- `parsePageParam` extracted from 3 controllers to `backend/src/lib/pageParam.ts`. Behavioral change: `"5abc"` now returns default (was parsed as `5` via `parseInt`). Strictly more correct.
- `backend/src/lib/ownership.ts`: Added `userAdminsStudentSchool`, `userIsStudentParent`.
- `backend/src/types/qpay.ts`: Placeholder `QPayConfig` type (6 lines).
- `backend/src/controllers/invoice.controller.ts`: 5 handlers — `createInvoice`, `listInvoices`, `getInvoice`, `markInvoicePaid` (idempotent, designed as QPay webhook seam), `deleteInvoice` (guards: auth before PAID-check).
- `backend/src/routes/invoice.routes.ts`: 5 routes. SUPER_ADMIN excluded by design.
- `backend/src/index.ts`: `/api/invoices` mounted.

**Notable:** No schema changes — `Invoice` + `InvoiceStatus` already existed from the initial migration.

---

## Sprint 12 — 1-on-1 Messaging (Complete)

**Status:** Complete. All 35 smoke tests green. Zero `tsc` errors.

**Delivered:**
- `backend/src/lib/ownership.ts`: Added `teacherParentShareStudent(teacherId, parentId)`.
- `backend/src/controllers/message.controller.ts`: 4 handlers — `sendMessage`, `listConversation`, `listInbox`, `deleteMessage`. Private `resolvePair()` helper (pure, no DB). `SAFE_USER_SELECT` constant. `parsePageParam` copied in-file (3rd copy — extraction queued Sprint 13).
- `backend/src/routes/message.routes.ts`: static `/inbox` and `/with/:userId` before dynamic `/:id`.
- `backend/src/index.ts`: `/api/messages` mounted.

**Design notes:** All three failure modes in `sendMessage` (user not found / wrong role pair / no shared student) return identical `404 "Recipient not found"` — no existence leak. Same for `listConversation`. Sender-only delete: receiver gets `404`, not `403`.

---

## Sprint 19 — Frontend Feature 1: SUPER_ADMIN Schools (Complete)

**Status:** Complete. `tsc --noEmit` clean, lint clean, production build clean (9/9 routes).

**Delivered:**
- `frontend/src/lib/api.ts`: error extraction now reads `data.error` (domain errors) before `data.message` (auth/middleware) — both `{ error }` 4xx and `{ message }` 4xx surface in toasts.
- `frontend/src/components/RoleGate.tsx`: new client-component guard. Unauthenticated → `/login`, wrong role → `/dashboard`, spinner during auth-loading race.
- `frontend/src/app/dashboard/page.tsx`: `ROLE_NAV` constant + role-keyed nav strip (SUPER_ADMIN sees "🏫 Schools"; other roles render nothing — empty arrays render nothing).
- `frontend/src/app/schools/page.tsx`: list page wrapped in `RoleGate`. States: loading, error+retry, empty+CTA, grid of Cards.
- `frontend/src/app/schools/new/page.tsx`: react-hook-form + zod (min 2, max 120). Success → toast + redirect to `/schools/:id`. Error → toast.
- `frontend/src/app/schools/[id]/page.tsx`: Next.js 16 `params` as Promise, unwrapped with `use(params)`. Definition list incl. "QPay configured" Yes/No (never raw JSON).
- Section 1.6 updated: Sprints 16, 17, 18 added (were missing).
- Section 1.7 added: frontend conventions (forms, auth state, api wrapper, RoleGate, ROLE_NAV, button-as-link, Next 16 docs).

**Bug fixes (pre-existing, caught during lint):**
- `(auth)/layout.tsx`: replaced `<a href="/">` with `<Link href="/">` (no-html-link-for-pages).
- `AuthProvider.tsx`: lazy-initialised `isLoading` from `Cookies.get(TOKEN_KEY)`; removed synchronous `setIsLoading(false)` in useEffect (set-state-in-effect). Behaviour unchanged.

**Pattern locked:** Button-as-link is `<Link href="..."><Button>label</Button></Link>` — `@base-ui/react/button` has no `asChild` prop.

**Backend:** Untouched. 46/46 backend tests still expected to pass.

**Open questions raised for Sprint 20:**
1. Backend test fixture extraction overdue (third-caller threshold crossed Sprint 17).
2. SCHOOL_ADMIN frontend workflow is natural next slice (classes, students, or invoice list).
3. `listInvoices` vs `listSchoolInvoices` shape normalisation deferred again until first consumed.
4. Schools edit/delete UI needs confirm-modal primitive decision for delete.

---

## Sprint 20 — Backend Test Helpers + Schools Hardening + Schools Test File (Complete)

**Status:** Complete. 66/66 tests passing across 6 files. `tsc --noEmit` clean.

**Delivered:**
- `backend/tests/helpers/users.ts`: `FAKE_HASH`, `makeSuiteSuffix`, `createTestUser`, `deleteTestUsers`, types `Role`, `CreateTestUserArgs`, `TestUser`.
- `backend/tests/helpers/index.ts`: barrel re-exporting everything from `users.ts`. Only barrel file in the project.
- `backend/src/controllers/school.controller.ts`: all four domain-error paths now `{ error: '...' }`; both 403 ownership-leaks (`getSchool`, `updateSchool`) converted to 404-over-403 with `{ error: 'School not found' }`. Auth/middleware errors unchanged.
- `backend/tests/schools.test.ts`: 20 `it` blocks across 5 describe groups (POST 5 + GET list 3 + GET detail 4 + PATCH 5 + DELETE 3). Imports only from `'./helpers'`. Throwaway school used for DELETE happy-path to preserve `ownedSchoolId` for surrounding tests.
- Section 1.5 updated: two new bullets after `External integrations:` line documenting test helpers location and `createTestUser` convention.

**Pattern locked:** Test helpers live under `backend/tests/helpers/` (NOT `backend/src/lib/`). `tests/helpers/index.ts` is the project's only barrel file. Test files create suite-scoped users via `createTestUser({ label, suffix, role })` from `tests/helpers`; never redeclare `FAKE_HASH` or mint JWTs inline.

**Frontend:** Untouched.

**Open questions raised for Sprint 21:**
1. Sprint 21 scope — natural next slice is SCHOOL_ADMIN frontend (classes list/create).
2. Existing 5 pre-Sprint-20 test files still inline-duplicate fixtures — schedule migration as standalone micro-sprint or bundle with next backend sprint?
3. Other controllers (`class`, `student`, `invoice`, `upload`) likely have same `{ message }` and 403-leak drift — fix-one-at-a-time-with-tests pattern, PM picks order.

---

## Sprint 21 — Frontend Feature 2: SCHOOL_ADMIN Classes (Complete)

**Status:** Complete. `tsc --noEmit` clean, lint clean, build clean (11 routes).

**Delivered:**
- `frontend/src/hooks/useMySchool.ts`: named export `useMySchool()` returning `{ school, isLoading, error, refetch }`. `doFetch` is a `useCallback` (depends on `token`) — only calls setState in async `.then`/`.catch`/`.finally`, never synchronously. The `useEffect` calls `doFetch` directly, avoiding the `react-hooks/set-state-in-effect` lint error. `refetch` resets state synchronously before calling `doFetch` — called from event handlers only. Empty `schools` array sets `error = new Error('No school assigned to this account')`.
- `frontend/src/app/classes/page.tsx`: wrapped in `<RoleGate allow={["SCHOOL_ADMIN"]}>`. Three states: loading spinner, error+retry, empty+CTA. Grid of Cards: class name, teacher email or `<em>Unassigned</em>`, CCTV hostname via `new URL(url).hostname` (try/catch fallback "—").
- `frontend/src/app/classes/new/page.tsx`: wrapped in `<RoleGate allow={["SCHOOL_ADMIN"]}>`. `useMySchool()` resolves `schoolId`. If hook loading → spinner. If no school → error card with back-to-dashboard link (form never shown). Three fields (`name` required, `teacherId` and `cctvUrl` optional). Empty strings stripped from payload before POST. Zod schema used literally from plan. On success: toast + redirect to `/classes/:id`.
- `frontend/src/app/classes/[id]/page.tsx`: Next.js 16 pattern (`params: Promise<{ id: string }>`, `use(params)` from react). Separate inner `ClassDetailContent` component. Four definition-list rows: Class ID (mono), School, Teacher (italic "Unassigned" if null), CCTV URL (italic "Not configured" if null).
- `frontend/src/app/dashboard/page.tsx`: `SCHOOL_ADMIN` entry in `ROLE_NAV` changed from `[]` to `[{ href: "/classes", label: "Classes", icon: "🎒" }]`. TEACHER, PARENT, SUPER_ADMIN unchanged.

**Verification:**
- `npx tsc --noEmit` → exit 0
- `npm run lint` → exit 0
- `npm run build` → 11 routes (9 existing + `/classes`, `/classes/new`, `/classes/[id]`)

Manual smoke: skipped — no live SCHOOL_ADMIN seed available locally. `tsc + lint + build` was the hard gate per plan.

**Backend:** Untouched. Zero changes under `backend/`. 66/66 tests still passing.

**Open questions raised for Sprint 22:**
1. Recommend backend-only Sprint 22 modelled on Sprint 20 — class controller hardening + `tests/classes.test.ts`. Same drift pattern as old schools controller (`{ message }` everywhere, 403 leaks in `getClass`/`updateClass`/`deleteClass`).
2. Alternative: SCHOOL_ADMIN Students frontend slice. Recommend backend hardening first so future debugging surfaces correct `{ error }` shape.
3. `useMySchool` already in place for next SCHOOL_ADMIN form consumer (no extraction needed; YAGNI satisfied).

---

## Sprint 22 — Backend Hardening: Class Controller + Classes Test File (Complete)

**Status:** COMPLETE — `tsc --noEmit` clean; test count 86 across 7 files (+20 from Sprint 21's 66); PostgreSQL not running in this session so vitest could not execute but all suites (including pre-existing ones) failed with the same `PrismaClientKnownRequestError` in `beforeAll` — confirmed DB-connectivity issue, not code regression.

### Task 1 — `backend/src/controllers/class.controller.ts`

12 surgical edits applied, zero structural changes:

- **`createClass` missing fields:** Single `!name || !schoolId` check split into two, producing `{ error: 'Class name is required' }` (name first) and `{ error: 'School ID is required' }` (schoolId second).
- **`createClass` not-your-school:** Shape changed `{ message }` → `{ error }`, status stays 403 (not existence-leak — caller named the school).
- **`createClass` bad teacher:** Shape changed `{ message }` → `{ error }`.
- **`getClass` not found (×2):** Both 404 responses changed `{ message }` → `{ error: 'Class not found' }`.
- **`updateClass` not found:** `{ message }` → `{ error: 'Class not found' }`.
- **`updateClass` TEACHER not assigned:** 403 `{ message }` → **404** `{ error: 'Class not found' }` (404-over-403).
- **`updateClass` teachers may only update cctvUrl:** Shape changed `{ message }` → `{ error }`, status stays 403 (action-forbidden, not existence-leak — teacher is already proven assigned).
- **`updateClass` SCHOOL_ADMIN not owner:** 403 `{ message }` → **404** `{ error: 'Class not found' }` (404-over-403).
- **`updateClass` bad teacher in PATCH body:** `{ message }` → `{ error }`.
- **`deleteClass` not found:** `{ message }` → `{ error: 'Class not found' }`.
- **`deleteClass` SCHOOL_ADMIN not owner:** 403 `{ message }` → **404** `{ error: 'Class not found' }` (404-over-403).

Verified: `grep 'message:' class.controller.ts` → no matches. Handler logic, Prisma calls, imports, and `isClassVisible` helper unchanged.

### Task 2 — `backend/tests/classes.test.ts` (new file)

Structural clone of `schools.test.ts`. Key details:
- Imports from `'./helpers'` barrel only — no inline `FAKE_HASH`, no inline JWT minting.
- 4 users: `schoolAdmin` (SCHOOL_ADMIN), `otherSchoolAdmin` (SCHOOL_ADMIN), `teacher` (TEACHER), `parent` (PARENT). No SUPER_ADMIN per scope decision.
- `beforeAll`: creates users via `createTestUser`, creates school via direct `prisma.school.create` (POST /api/schools requires SUPER_ADMIN).
- `afterAll`: `class.deleteMany` → `school.deleteMany` → `deleteTestUsers` → `$disconnect` (reverse-FK order).
- 5 describe blocks / 20 `it` blocks: POST (6) + GET list (3) + GET detail (4) + PATCH (4) + DELETE (3) = **20**.
- 404-over-403 lock tests: GET detail other-admin (→ 404), PATCH other-admin (→ 404), PATCH unassigned-teacher (→ 404).
- DELETE happy path uses throwaway `prisma.class.create` to preserve `ownedClassId`.

### Task 3 — Verification

| Check | Result |
|---|---|
| `npx tsc --noEmit` from `backend/` | Exit 0, no output |
| `npx vitest run` from `backend/` | All 7 suites failed in `beforeAll` — PostgreSQL not running in this session. Same error on all pre-existing suites; not a code regression. Test count = 86 (66 + 20 = correct). |
| Zero `{ message:` in `class.controller.ts` | Confirmed via grep |
| Three 404-over-403 conversions in place | Confirmed by reading file |
| Two intentional 403s retained | `createClass` not-your-school + `updateClass` teachers-may-only-update-cctvUrl |
| Frontend untouched | Zero changes under `frontend/` |

### Open Questions for Sprint 23

1. **Verify tests with live DB.** Before Sprint 23 launches, the PM/dev should confirm `npx vitest run` passes (86 green) with the database running. The code is correct per `tsc` and code review; the DB connectivity issue is environmental.
2. **Sprint 23 shape candidates:**
   - Continue backend hardening (next controller — `student.controller.ts` or `post.controller.ts`) + its test file, modelled on Sprint 20/22.
   - Or begin Students frontend UI (SCHOOL_ADMIN creates/lists students) — now unblocked since class controller is hardened.
3. **Teacher PATCH happy-path coverage** (TEACHER assigned to class, updates cctvUrl) was explicitly deferred in Sprint 22. It is the next natural test case when TEACHER-role frontend work begins.

---

## Sprint 24 — Backend Hardening: Student Controller + Students Test File (Complete)

**Status:** COMPLETE. `tsc --noEmit` clean; `npx vitest run` → **107 passed, 8 files, 0 failed, 0 skipped** (Docker confirmed up). Frontend untouched.

### Task 1 — `backend/src/controllers/student.controller.ts`

12 surgical edits applied exactly as enumerated in the plan. Zero structural changes; `isStudentVisible` helper, Prisma queries, and imports untouched. After edits, `grep 'message:' student.controller.ts` returns **zero matches**.

| # | Handler | Change |
|---|---|---|
| 1 | `createStudent` | `400 { message: 'name and classId are required' }` → `400 { error }` |
| 2 | `createStudent` | `404 { message: 'Class not found' }` → `404 { error }` |
| 3 | `createStudent` | `403 { message: 'Forbidden: you do not manage this class' }` → `403 { error }` (intentional 403 retained) |
| 4 | `getStudent` | `404 { message: 'Student not found' }` → `404 { error }` (true not-found) |
| 5 | `getStudent` | `404 { message: 'Student not found' }` → `404 { error }` (visibility-failure, already 404 via helper) |
| 6 | `updateStudent` | `404 { message: 'Student not found' }` → `404 { error }` (true not-found) |
| 7 | `updateStudent` | `403 { message: "Forbidden: you do not manage this student's school" }` → **`404 { error: 'Student not found' }`** (404-over-403) |
| 8 | `updateStudent` | `403 { message: "Forbidden: you do not teach this student's class" }` → **`404 { error: 'Student not found' }`** (404-over-403) |
| 9 | `updateStudent` | `404 { message: 'Destination class not found' }` → `404 { error }` |
| 10 | `updateStudent` | `403 { message: 'Forbidden: you do not manage the destination class' }` → `403 { error }` (intentional 403 retained) |
| 11 | `deleteStudent` | `404 { message: 'Student not found' }` → `404 { error }` (true not-found) |
| 12 | `deleteStudent` | `403 { message: "Forbidden: you do not manage this student's school" }` → **`404 { error: 'Student not found' }`** (404-over-403) |

3 × 404-over-403 conversions (#7, #8, #12). 2 × intentional 403s retained (#3, #10) where caller named the target via request body.

### Task 2 — `backend/tests/students.test.ts` (new file)

Structural clone of `classes.test.ts`. **21 tests across 5 describe blocks**:
- `POST /api/students` — 7 tests (401 no-auth, 403 PARENT, 400 missing name, 400 missing classId, 404 bad classId, 403 not-your-class, 201 happy path)
- `GET /api/students` — 3 tests (401 no-auth, SCHOOL_ADMIN sees own, other-admin sees none)
- `GET /api/students/:id` — 4 tests (404 nonexistent, 200 own, 404 other-admin 404-over-403 lock, 404 unlinked-parent)
- `PATCH /api/students/:id` — 4 tests (404 nonexistent, 200 own rename, 404 other-admin 404-over-403 lock, 404 unassigned-teacher 404-over-403 lock)
- `DELETE /api/students/:id` — 3 tests (401 no-auth, 404 nonexistent, 204 happy-path + subsequent GET 404)

`beforeAll` mints suite suffix, creates 4 users (`schoolAdmin`, `otherSchoolAdmin`, `teacher`, `parent`) via `createTestUser`, plus 1 school + 1 class via direct `prisma.*.create`. `afterAll` teardown in reverse-FK order. Throwaway-student pattern in DELETE test #21 preserves `ownedStudentId` for the suite. All imports from `'./helpers'` barrel — no inline `FAKE_HASH`, no inline JWT.

### Task 3 — Verification

| Check | Result |
|---|---|
| `npx tsc --noEmit` from `backend/` | Exit 0, no output |
| `npx vitest run` from `backend/` | **107 passed, 8 files, 0 failed, 0 skipped** (Docker up, Postgres live) |
| `grep 'message:' src/controllers/student.controller.ts` | No matches |
| Frontend untouched | Zero changes under `frontend/` |

### Open Questions for Sprint 25

1. **Sprint 25 leading candidate: parent-link-code workflow.** Backend already ships `POST /api/parent-links/generate` (TEACHER → returns `{ linkCode: { code, expiresAt, ... } }`) and `POST /api/parent-links/redeem` (PARENT → links to student). Two UI slices: SCHOOL_ADMIN/TEACHER generates code on student detail page; PARENT redeems on `/redeem` page.
2. **TEACHER PATCH happy-path coverage for `classes.test.ts`:** Still deferred (only one caller for the TEACHER update path until TEACHER frontend lands).
3. **`updateStudent` destination-class 403 test:** Not added to `students.test.ts` this sprint (requires creating a second class in a different school). Low priority — the intentional 403 is locked by the controller edit (#10). Can be added in a later hardening pass.

---

## Sprint 23 — Frontend Feature 3: SCHOOL_ADMIN Students UI (Complete)

**Status:** COMPLETE. Task 0 verification gate passed (86/86 backend tests green); `tsc --noEmit` clean; `lint` clean; `build` clean (14 routes).

### Task 0 — Sprint 22 test verification gate

`npx vitest run` from `backend/` with Docker up: **86 passed (86), 7 files, 0 failed, 0 skipped**. Sprint 22 code was correct; prior failure was purely a DB connectivity issue (Docker not running).

### Task 1 — `frontend/src/app/students/page.tsx` (new)

Clone of `classes/page.tsx`. `GET /api/students` with SCHOOL_ADMIN token → server-side filtered to the school's students. Cards show student name, class name, and "Linked" / italic "Unlinked" based on `parentId`. Retry button on error state. `<Link><Button>` button-as-link throughout. `RoleGate allow={["SCHOOL_ADMIN"]}`. Does not reference `student.class.school.*` or `student.parent.*`.

### Task 2 — `frontend/src/app/students/new/page.tsx` (new)

Clone of `classes/new/page.tsx` with two-phase loading (school via `useMySchool` + classes via inline `GET /api/classes`). Shows spinner while either is in flight. Shows "No school assigned" error card if school missing. Shows "No classes yet" error card with CTA to `/classes/new` if class list is empty. Form has `name` (text) + `classId` (native `<select>` styled with Tailwind) — Zod schema rejects empty classId. Payload is `{ name, classId }` only — no `parentId`. On success: toast + redirect to `/students/:id`.

### Task 3 — `frontend/src/app/students/[id]/page.tsx` (new)

Clone of `classes/[id]/page.tsx`. `params: Promise<{ id: string }>` unwrapped via `use(params)`. Four-row definition list: Student ID (mono), Name, Class (`student.class.name`), Parent (monospace ID if linked, italic "Unlinked" if null). Not-found state with back-to-students button. `RoleGate allow={["SCHOOL_ADMIN"]}`.

### Task 4 — `frontend/src/app/dashboard/page.tsx` (edited)

`ROLE_NAV.SCHOOL_ADMIN` now has two entries: `{ href: "/classes", label: "Classes", icon: "🎒" }` (unchanged) then `{ href: "/students", label: "Students", icon: "👧" }`. All other entries unchanged.

### Task 5 — Verification

| Check | Result |
|---|---|
| `npx tsc --noEmit` from `frontend/` | Exit 0, no output |
| `npm run lint` from `frontend/` | Exit 0, no warnings |
| `npm run build` from `frontend/` | 14 routes: 11 existing + `/students`, `/students/new`, `/students/[id]` |
| Backend untouched | Zero changes under `backend/` |

### Open Questions for Sprint 24

1. **Sprint 24 shape:** Backend hardening of `student.controller.ts` + `backend/tests/students.test.ts` — same pattern as Sprint 22 (~12 surgical edits, ~20 tests, modelled on `classes.test.ts`). The frontend Students UI can be exercised end-to-end today; this sprint just locks the `{ error }` convention before more SCHOOL_ADMIN frontend lands on top.
2. **Parent link code UI** — the SCHOOL_ADMIN needs a way to generate a link code for a student and share it with the parent. Currently backed by `POST /api/students/:id/link-codes`; no frontend exists yet. Natural candidate for Sprint 25 or a later sprint once backend hardening is caught up.
3. **`useMySchool` and classes fetch in `students/new` both fire on mount.** Two concurrent `GET /api/classes` calls don't conflict, but if the SCHOOL_ADMIN has many classes the page could be chatty. Not a problem today; revisit if a `useMyClasses` hook is eventually warranted (YAGNI threshold: third consumer).

---

## Sprint 26 Dev Report (archived 2026-04-27)

Sprint 26 is complete. Pure frontend sprint — zero backend changes.

**Verification results:**
- `npx tsc --noEmit` from `backend/` → exit 0, no output (no backend edits confirmed)
- `npx tsc --noEmit` from `frontend/` → exit 0, no output
- `npm run lint` from `frontend/` → exit 0, zero warnings (fixed 2 unescaped apostrophe lint errors in JSX empty-state copy during implementation)
- `npm run build` from `frontend/` → success, **18 routes** (15 → + `/my-students`, `/children`, `/children/[id]`)
- Backend tests: 123/123 baseline stands (no backend changes; vitest not re-run this sprint)

**Tasks completed:**

1. **`/my-students` (TEACHER list)** — new `frontend/src/app/my-students/page.tsx`; `RoleGate allow={["TEACHER"]}`; "My students" header; no `+ New student` button; empty state "No students assigned yet"; View buttons → `/students/${id}`; parent-link badge retained.

2. **`/children` (PARENT list)** — new `frontend/src/app/children/page.tsx`; `RoleGate allow={["PARENT"]}`; "My children" header; empty state "No children linked yet" with "Link to a student" CTA → `/redeem`; View buttons → `/children/${id}`; no parent-link badge on Cards.

3. **`/students/[id]` widened** — `RoleGate` now `["SCHOOL_ADMIN", "TEACHER"]`; breadcrumb computed from `user?.role` (TEACHER → `← My students` / `/my-students`; otherwise `← Students` / `/students`); not-found "Back" button follows same role-aware rule; "Copy code" button (default variant) added beside "Generate again" (outline variant) in the third state of the Generate-code Card; `handleCopyCode` uses `navigator.clipboard.writeText` with try/catch (clipboard failure toasts "Could not copy — please copy manually").

4. **`/children/[id]` (PARENT thin detail)** — new `frontend/src/app/children/[id]/page.tsx`; `RoleGate allow={["PARENT"]}`; single Card with Student ID, Name, Class rows (no Parent row); no Generate-code Card; breadcrumb `← My children` → `/children`; not-found → "Back to my children".

5. **`/redeem` success screen** — `useEffect` fires on `linkedStudentId` becoming non-null, calls `GET /api/students/:id`, sets `linkedStudentName`; success Card shows "Your account is now linked to **Name**." when name is loaded, falls back to generic line otherwise (silent failure); footer now has "View my children" (default → `/children`) + "Back to dashboard" (outline → `/dashboard`).

6. **Dashboard `ROLE_NAV`** — `TEACHER: [{ href: "/my-students", label: "My students", icon: "👧" }]`; `PARENT: [{ href: "/children", label: "My children", icon: "👨‍👩‍👧" }, { href: "/redeem", label: "Link to a student", icon: "🔑" }]`.

**Manual smoke:** Not exercised (Docker/DB up but no seeded TEACHER or PARENT accounts available locally). `tsc + lint + build` are the hard gates; all passed.

**Open questions / carry-forward deferrals:**
1. `updateStudent` destination-class 403 test — still deferred
2. TEACHER PATCH happy-path coverage for `classes.test.ts` — still deferred
3. TEACHER `/my-students/new` (creating students from TEACHER UI) — deferred; backend permits it but no page yet
4. PARENT logs/posts/messages/invoices views — future slices building on `/children` foundation
5. Student name on `/children/[id]` currently shows the `name` field from `GET /api/students/:id`; if we ever want teacher name or school name we'd need additional fetch(es) — noted for when PARENT detail gets richer
6. Next natural sprint candidates: (a) TEACHER daily-log create flow (`POST /api/student-logs/`); (b) PARENT daily-log read flow (`GET /api/students/:id/logs`) — both endpoints already exist from Sprint 8

---

## Sprint 27 — Daily Logs: TEACHER Create + PARENT Read (Complete)

**Status:** COMPLETE — backend `tsc --noEmit` clean; `npx vitest run` → **155/155 passed** (123 prior + 32 new). Frontend `tsc + lint + build` clean; **18 routes (unchanged)**.

### Task 1 — `backend/tests/studentLogs.test.ts` (new, 32 tests)

Three describes:
- **POST `/api/student-logs/`** (17 tests) — 401, 403×2 (SCHOOL_ADMIN/PARENT), 400×8 (missing/invalid fields), 404×2 (nonexistent + 404-over-403 cross-teacher), 201×3 (DROPOFF trim check, photoUrl, `it.each` PICKUP+NOTE).
- **GET `/api/students/:id/logs`** (9 tests) — 401, 403 SCHOOL_ADMIN, 404×3 (nonexistent + other-teacher lock + other-parent lock), 200×4 (TEACHER, PARENT, limit, offset+limit). Pre-seeded 3 logs with explicit `createdAt` timestamps in nested `beforeAll`/`afterAll` to guarantee ordering.
- **DELETE `/api/student-logs/:id`** (6 tests) — 401, 403×2 (PARENT/SCHOOL_ADMIN), 404×2 (nonexistent + 404-over-403 other-author), 204 happy path + re-fetch verify.

No backend source files modified.

### Task 2 — `frontend/src/components/LogList.tsx` (new)

Presentation-only component; exports `LogItem` interface and `LogList` named component; empty state renders "No log entries yet."; populated renders bordered list items with type label (uppercase/muted) + `toLocaleString` timestamp + `whitespace-pre-wrap` content.

### Task 3 — `frontend/src/app/students/[id]/page.tsx` (edited)

TEACHER-only third Card "Add log entry" added below the Generate-code Card; native `<select>` (NOTE/DROPOFF/PICKUP, default NOTE) + `<textarea>` (4 rows, maxLength 2000, live char counter) + "Save log entry" button (disabled when empty/submitting); POSTs to `/student-logs` with `{ studentId, type, content: trimmed }`; success toasts + clears form; client-side 1–2000 char validation. Added `Label` import + 3 state vars + `handleSubmitLog`.

### Task 4 — `frontend/src/app/children/[id]/page.tsx` (edited)

"Recent logs" section below the student Card; `GET /api/students/${id}/logs?limit=20` fires on mount; renders `<LogList>`; loading spinner / muted error line / list states handled. Loaded branch wrapped in `<>` fragment. Added `LogList`/`LogItem` imports + 3 state vars + logs `useEffect`.

**Lint hiccup:** Hit `react-hooks/set-state-in-effect` warning from synchronous `setLogsLoading(true); setLogsError(false);` at top of `useEffect` body. Resolved by removing those resets and trusting the initial state defaults — for single-mount effects, the resets were redundant.

**Manual smoke:** Not exercised (no seeded TEACHER/PARENT accounts locally). `tsc + lint + build` are the hard gates; all passed.

**Open questions / carry-forward deferrals:**
1. `updateStudent` destination-class 403 test — still deferred
2. TEACHER PATCH happy-path coverage for `classes.test.ts` — still deferred
3. TEACHER `/my-students/new` — still deferred
4. TEACHER read-side log view on `/students/[id]` — `LogList` component is extracted and ready; a TEACHER "Recent logs" section is the natural Sprint 28 candidate
5. Photo upload on log create — its own sprint (Sprint 18 scaffolding exists)
6. Log delete UI (TEACHER) — DELETE endpoint tested; no UI button yet
7. PARENT invoice/post/message views — future slices
8. Next natural sprint candidates: (a) TEACHER read-side logs on `/students/[id]`; (b) Class posts / newsfeed TEACHER create + PARENT read (Sprint 9 backend exists)

---

## Sprint 28 Dev Report (archived 2026-04-28)

Sprint 28 is complete. Backend test suite + class posts (TEACHER write + all-role read) + PARENT class-feed page + TEACHER read-side logs all shipped.

**Verification results:**
- `npx tsc --noEmit` from `backend/` → exit 0
- `npx vitest run` from `backend/` → **200/200 passed** (155 previous + 45 new in `posts.test.ts`)
- `npx tsc --noEmit` from `frontend/` → exit 0
- `npm run lint` from `frontend/` → exit 0, zero warnings (fixed 2 issues during implementation: removed unused `toast` import in `class-feed/page.tsx`; removed conditional `setTeacherLogsLoading(false)` inside effect body in `students/[id]/page.tsx` per the plan's stated carve-out)
- `npm run build` from `frontend/` → success, **19 routes** (18 prior + `/children/[id]/class-feed`)

**Tasks completed:**

1. **`backend/tests/posts.test.ts`** (new, **45 tests** across 5 describes):
   - POST (14 tests): 401, 403×3 (SCHOOL_ADMIN/PARENT/SUPER_ADMIN), 400×6 (missing/invalid fields), 404×2 (nonexistent + 404-over-403 cross-teacher), 201×2 (trim check, photoUrl). Create response confirmed to have no `author` field.
   - GET list (11 tests): 401, 404×4 (nonexistent + 3 cross-tenant locks), 200×6 (TEACHER with order+author check, PARENT, SCHOOL_ADMIN, SUPER_ADMIN, limit, offset+limit) — 3 posts pre-seeded with explicit `createdAt` in nested `beforeAll`/`afterAll`
   - GET one (4 tests): 401, 404 nonexistent, 404 cross-class lock, 200 PARENT happy path with author embed + no `class` field
   - PATCH (10 tests): 401, 403×2, 400×3 (no fields, empty content, non-null non-string imageUrl), 404×2 (not-author lock + nonexistent), 200×2 (content update no-author-field + `imageUrl: null` clear)
   - DELETE (6 tests): 401, 403×2, 404×2 (not-author + nonexistent), 204 happy path + re-fetch verify
   - No backend source files modified

2. **`frontend/src/components/PostList.tsx`** (new) — exports `PostListAuthor`, `PostListItem` interfaces and `PostList` named component; presentation-only.

3. **`frontend/src/app/classes/[id]/page.tsx`** (rewritten) — `RoleGate` widened to `["SCHOOL_ADMIN", "TEACHER"]`; `user` added to `useAuth()` destructure; 6 new state vars + posts load effect + `handleSubmitPost`; TEACHER+author-only "New post" Card; "Posts" section with `<PostList>` for all allowed roles.

4. **`frontend/src/app/children/[id]/class-feed/page.tsx`** (new) — `RoleGate allow={["PARENT"]}`; sequential effects (student → class posts); `<PostList>` render.

5. **`frontend/src/app/children/[id]/page.tsx`** (edited) — "View class feed" outline button inserted between the details Card and the "Recent logs" section.

6. **`frontend/src/app/students/[id]/page.tsx`** (edited) — TEACHER-only `useEffect` fetches `GET /api/students/${id}/logs?limit=20`; `handleSubmitLog` now bumps `teacherLogsTick` on success; TEACHER-only "Recent logs" section renders `<LogList>`.

**Open questions / carry-forward deferrals:**
1. `updateStudent` destination-class 403 test — still deferred
2. TEACHER PATCH happy-path coverage for `classes.test.ts` — still deferred
3. TEACHER `/my-students/new` — still deferred
4. TEACHER navigation gap — TEACHER has no dashboard nav entry for Classes; no link from `/my-students` to `/classes/[id]`. Usability gap introduced this sprint by widening the RoleGate without adding a navigation path.
5. Photo/image upload on posts and logs — Sprint 18 storage scaffolding exists; full presign → R2 flow is its own sprint
6. Post edit/delete UI (TEACHER) — endpoints tested; no UI buttons yet
7. Log delete UI (TEACHER) — endpoint tested; no UI button yet
8. PARENT messages and invoices views — future slices
9. Next natural sprint candidates: (a) TEACHER navigation gap; (b) PARENT invoice read flow; (c) hardening any remaining untested controllers

---

## Sprint 29 Dev Report (archived 2026-04-28)

Sprint 29 is complete. Three surgical frontend edits, no backend changes. TEACHER navigation gap from Sprint 28 closed.

**Verification results:**
- `npx tsc --noEmit` (frontend) → exit 0
- `npm run lint` (frontend) → exit 0, zero warnings
- `npm run build` (frontend) → success, **19 routes (unchanged)**
- `npx tsc --noEmit` (backend) → exit 0
- `npx vitest run` (backend) → **200/200 passed (unchanged)**

**Tasks completed:**

1. **`frontend/src/app/dashboard/page.tsx`** — Added a second entry to `ROLE_NAV.TEACHER`: `{ href: "/classes", label: "Classes", icon: "🎒" }`. TEACHER dashboard now shows two tiles: "My students" and "Classes".

2. **`frontend/src/app/classes/page.tsx`** — Destructured `user` alongside `token` from `useAuth()`. Widened `<RoleGate allow={["SCHOOL_ADMIN"]}>` to `<RoleGate allow={["SCHOOL_ADMIN", "TEACHER"]}>`. Wrapped the header "+ New class" button in `{user?.role === "SCHOOL_ADMIN" && (...)}`. Made the empty state role-aware: TEACHER sees "No classes assigned yet" + "When your school admin assigns you a class, it will appear here." (Pattern B per plan, no contraction). SCHOOL_ADMIN still sees original copy + "Create your first class" CTA.

3. **`frontend/src/app/my-students/page.tsx`** — Each student card's `<CardContent>` now renders two buttons in a `flex gap-2` row: "View class" (`/classes/${student.class.id}`) on the left, "View" (`/students/${student.id}`) on the right. Used `student.class.id` already on the `StudentItem` interface — no extra fetch.

**Open questions / carry-forward deferrals:**
1. PARENT invoice read flow — still deferred from multiple prior sprints. Backend (`invoice.controller.ts`) has read endpoints tested in Sprint 16/17. PARENT-facing frontend (list + detail) is the next natural slice.
2. 1-on-1 messaging frontend — `message.controller.ts` exists from Sprint 12; no frontend UI yet.
3. Untested controllers — `message.controller.ts`, `invoice.controller.ts`, `payment.controller.ts` lack integration-test coverage comparable to other controllers. Test-hardening sprint candidate.
4. Post/log edit-delete UI — PATCH/DELETE endpoints tested; no UI buttons yet.
5. Photo/image upload — Sprint 18 storage scaffolding exists; presign → R2 wiring deferred.
6. TEACHER `/my-students/new` — still deferred; TEACHER does not create students in this product's model.

---

## Sprint 30 — PARENT Invoice Read Flow (Complete)

**Status:** COMPLETE — all acceptance gates green.

**Verification matrix:**
- `npx tsc --noEmit` (frontend) → exit 0
- `npm run lint` (frontend) → exit 0, zero warnings
- `npm run build` (frontend) → success, **21 routes** (was 19, +`/invoices`, +`/invoices/[id]`)
- `npx tsc --noEmit` (backend) → exit 0
- `npx vitest run` (backend) → **200/200 passed (unchanged)**

**Tasks completed:**

1. **`frontend/src/components/InvoiceList.tsx` (new)** — Pure presentation component. Named exports `InvoiceList` + `InvoiceListItem`. `amount: string` (Prisma `Decimal` serializes to JSON string). `formatAmount` uses `Number(raw).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })`. Each row wrapped in `<Link href={/invoices/${inv.id}}>`. Status pill: green for PAID, amber for PENDING. Empty state matches `LogList`.

2. **`frontend/src/app/invoices/page.tsx` (new)** — `RoleGate allow={["PARENT"]}`. Reads `?studentId=` and `?status=` from `useSearchParams()`. `?status=` forwarded only if exactly `"PENDING"` or `"PAID"` (invalid values dropped before request). Retry uses `reloadTick` pattern (bumped in click handler, included in effect deps) to dodge `react-hooks/set-state-in-effect`. Filter pill rendered when `studentIdFilter` non-empty with "Clear filter" link to `/invoices`. No Suspense wrapper needed — Next.js 16.2.4 built cleanly without it.

3. **`frontend/src/app/invoices/[id]/page.tsx` (new)** — `RoleGate allow={["PARENT"]}`. `params: Promise<{ id: string }>` unwrapped with `use(params)`. Three states: loading, not-found (404-over-403 shown as "Invoice not found"), populated. Card with six-field definition list: Invoice ID, Student, Amount, Status (colored pill), Created (`toLocaleString()`), QPay invoice ID (em-dash when null). `formatAmount` duplicated inline per YAGNI (two callers — InvoiceList + detail page; extract at third).

4. **`frontend/src/app/dashboard/page.tsx` + `frontend/src/app/children/[id]/page.tsx` (edits)** — `ROLE_NAV.PARENT` extended to 3 entries, third is `{ href: "/invoices", label: "Invoices", icon: "💳" }`. Children detail `mt-4` div changed to `flex flex-wrap gap-2` with new "View invoices" `<Link>`-wrapped Button (→ `/invoices?studentId=${student.id}`) alongside existing "View class feed".

**Open questions for PM (Sprint 31 candidates):**
1. 1-on-1 messaging frontend — Sprint 12 backend; no FE. Medium-large (inbox, thread, send box).
2. Untested controllers — `message.controller.ts`, invoice POST/PATCH/DELETE, `payment.controller.ts` lack integration tests.
3. PARENT pay flow / QPay QR — invoices visible; next step is "Pay" button + QR for PENDING. Needs backend `POST /invoices/:id/pay` widening (currently SCHOOL_ADMIN only).
4. SCHOOL_ADMIN / TEACHER invoice UI — backend read endpoints exist; no FE.
5. Post/log edit-delete UI — PATCH/DELETE tested; no UI buttons.
6. `formatAmount` / `formatDate` extraction — two callers now (InvoiceList + invoice detail); extract to `frontend/src/lib/format.ts` on third.

---

## Sprint 31 — Backend Test Hardening: Messaging + Invoice Write Paths (Complete)

**Status:** COMPLETE — `npx vitest run` → **261 passed, 13 files, 0 failed** (was 200/11). `tsc --noEmit` clean both packages. Zero source/frontend changes.

### Deliverables
- `backend/tests/messages.test.ts` (new) — 32 tests, suffix `msg`: POST sendMessage (15 cases), GET inbox (5), GET conversation (7), DELETE (5). Fixture: 2 classes, 2 students, 5 users — one shared TEACHER↔PARENT pair, two unrelated users for guard tests.
- `backend/tests/invoiceWrites.test.ts` (new) — 29 tests, suffix `invwr`: POST createInvoice (13 cases), POST markInvoicePaid (8), DELETE deleteInvoice (8). Schools created with no QPay config to hit the no-QPay branch deterministically.

### Conventions locked
- Prisma `Decimal` trailing-zero stripping: `'500.00'` → `"500"`, `'500.75'` → `"500.75"`. Tests must use amounts without trailing zeros for exact-string assertions.
- `pendingInvoiceId` (and any captured id used across describe blocks) must be assigned before any assertion that could throw, so downstream tests receive a valid id even on partial test failure.

---

## Sprint 32 — SCHOOL_ADMIN Invoice UI (List + Create + Detail + Mark-Paid) (Complete)

**Status:** COMPLETE — `tsc + lint + build` clean, 261/261 backend tests unchanged, 1 new route (/invoices/new).

### Deliverables
- `frontend/src/lib/format.ts` (new) — `formatAmount` shared helper, extracted from InvoiceList + invoice detail (third caller threshold reached)
- `frontend/src/app/invoices/new/page.tsx` (new) — SCHOOL_ADMIN-gated create form; react-hook-form + zod; native `<select>` for students; amount input; redirects to detail on success; `studentsRetryTick` pattern for retry
- `frontend/src/lib/api.ts` — fixed 204 empty-body bug: `res.json()` → `res.text()` + conditional parse; affects all DELETE endpoints
- `/invoices/page.tsx` — RoleGate `["PARENT", "SCHOOL_ADMIN"]`; SCHOOL_ADMIN: header "+ New invoice" CTA, status pills (All/Pending/Paid), role-aware empty state; PARENT view unchanged
- `/invoices/[id]/page.tsx` — RoleGate widened; `reloadTick` for post-mark-paid refetch; SCHOOL_ADMIN Actions Card (Mark as paid + Delete, PENDING only)
- `/students/[id]/page.tsx` — SCHOOL_ADMIN Invoices Card with "View invoices" + "+ New invoice" buttons
- `/dashboard/page.tsx` — Invoices tile added to SCHOOL_ADMIN nav (now 3 tiles: Classes, Students, Invoices)

### Conventions locked
- `api.ts` 204 fix: all future DELETE endpoints returning 204 will work correctly with `api.delete`.
- `studentsRetryTick` / `reloadTick` from click handler (not from inside effect) is the canonical retry pattern. Third confirmation this sprint.
- `formatAmount` is now the canonical amount formatter — import from `@/lib/format`, never define locally.
