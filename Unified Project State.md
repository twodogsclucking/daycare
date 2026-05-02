# Daycare.mn — Unified Project State

---

## HOW TO USE THIS FILE

Single handoff document between the **Project Manager (PM)** and the **Developer**. Loaded explicitly by the agent on each turn — keep it lean.

### PM Turn — triggered by "@agent-project-manager Your turn"
1. Read this file (Sections 1–3).
2. Read `sprint-history.md` ONLY if Section 3 lacks the historical context needed to plan.
3. Retro from Section 3 → write next sprint plan into Section 2 (replace prior plan entirely).
4. Replace Section 3 with a brief PM handoff note. Save. STOP.

### Developer Turn — triggered by "Developer's turn"
1. Read Section 2 fully.
2. Implement. Run `tsc --noEmit`, boot check, relevant tests.
3. Write completion report into Section 3 (replace PM handoff note). Save. STOP.

### Rules
- Section 2 = ONLY the current sprint plan. Section 3 = ONLY the current sprint's dev report or PM handoff.
- Old reports move to `sprint-history.md` (not auto-loaded — read on demand).
- Section 1 is slow-changing blueprint. Do not put sprint history in Section 1.

---

## SECTION 1: PROJECT BLUEPRINT (Read-Only)

### 1.1 Project Overview
Daycare.mn is a SaaS platform for kindergartens in Mongolia. Web (Next.js) now, React Native mobile later. Role-based access, real-time chat, CCTV streaming, QPay payments.

### 1.2 Tech Stack
- **Infra:** Docker & docker-compose
- **Frontend:** Next.js 16 / React 19, TypeScript, Tailwind, shadcn/ui
- **Backend:** Node.js, Express v5, TypeScript
- **DB:** PostgreSQL + Prisma ORM v7 (`prisma.config.ts` + `@prisma/adapter-pg`)
- **Storage:** Cloudflare R2 / AWS S3
- **Real-time:** Socket.io
- **Media:** MediaMTX (RTSP → WebRTC/HLS)

### 1.3 Roles
- **SUPER_ADMIN** — platform ops, school onboarding
- **SCHOOL_ADMIN** — teachers, classes, billing, CCTV config
- **TEACHER** — student logs, newsfeed, parent messaging
- **PARENT** — child info, QPay payments, CCTV access

### 1.4 Database Schema (current — post all migrations)
- `User`: id, email, passwordHash, role, createdAt, updatedAt
- `School`: id, name, qpayConfig (Json?), qpayCallbackSecret (String?), superAdminId *(unique — one school per admin)*
- `Class`: id, name, schoolId, teacherId, cctvUrl
- `Student`: id, name, classId, parentId
- `Post`: id, content, imageUrl, classId, authorId, createdAt, updatedAt
- `Log`: id, type (DROPOFF/PICKUP/NOTE), content, photoUrl, studentId, authorId, createdAt, updatedAt
- `Message`: id, content, senderId, receiverId, createdAt, updatedAt
- `Invoice`: id, amount (Decimal 10,2), status (PENDING/PAID), qpayInvoiceId?, studentId, createdAt, updatedAt
- `Payment`: id, invoiceId, qpayInvoiceId, qpayPaymentId, status, amount (Decimal 10,2), receivedAt, signatureValid
- `ParentLinkCode`: id, code (unique), studentId, createdById, expiresAt, consumedAt?, consumedById?
- `Upload`: id, ownerId, storageKey (unique), mimeType, sizeBytes, status (PENDING/COMPLETED), createdAt, completedAt?

**Decimal serialization quirk:** Prisma serializes `Decimal` to JSON strings with trailing zeros stripped — `500.00` → `"500"`, `500.50` → `"500.5"`. Frontend uses `formatAmount` from `frontend/src/lib/format.ts`. Test assertions must avoid trailing-zero literals.

### 1.5 Backend Conventions (load-bearing — never break)
- `{ error: '...' }` for domain errors; `{ message: '...' }` for auth/middleware
- 404-over-403 for existence-leak prevention on id-addressed resources (combined error string for both branches)
- Never bare `include: { user: true }` — always explicit `select: { id, email, role }`
- `parsePageParam` lives in `backend/src/lib/pageParam.ts`
- DB-hitting ownership helpers live in `backend/src/lib/ownership.ts` only
- Pure helpers (no DB) stay private in the controller that needs them
- YAGNI: extract shared helpers at the third caller, not the second
- Manual guards only — no Zod on the backend
- `req.params['id'] as string` cast (Express v5 types params as `string | string[]`)
- External integrations: interface in `types/`, implementations in `services/`, factory `get*Client()`
- Authenticated REST: `express.json()` (app-level). Webhooks: `express.raw()` (route-level, manual JSON parse after HMAC verify)
- Test helpers under `backend/tests/helpers/` (NOT `src/lib/`); `tests/helpers/index.ts` is the project's only barrel file
- Test files use suite-scoped `createTestUser({ label, suffix, role })` from `tests/helpers`; never redeclare `FAKE_HASH` or mint JWTs inline
- New test file = new prefix (avoid collisions with existing prefixes — see backend MEMORY)

### 1.6 Sprint Status (compact)
- **Sprints 1–18:** Backend buildout — auth, school/class/student CRUD, parent-link codes, logs, posts, messaging, invoice CRUD, QPay scaffold + callback hardening + audit, file upload stub. Test suite reached 46 tests.
- **Sprints 19–24:** First frontend slices (Schools, Classes, Students UIs) interleaved with backend hardening sprints (`{error}` shape, 404-over-403, fixture extraction). Test suite reached 107.
- **Sprints 25–29:** Parent-link workflow + TEACHER/PARENT frontend slices + daily logs end-to-end + class posts/newsfeed. TEACHER nav-gap fix. Test suite reached 200.
- **Sprints 30–33:** Invoice frontend (PARENT then SCHOOL_ADMIN), `formatAmount` shared helper, `api.delete` 204-fix, messaging frontend (inbox + thread). Test suite reached 261.
- **Sprint 34:** PARENT QPay pay flow — `POST /api/invoices/:id/qr`, QR display Card with 5s polling. 272 tests / 14 files.
- **Sprint 35:** SCHOOL_ADMIN QPay config UI (`/settings/qpay`) + `qpayConfig.controller` test coverage (`qpcfg` prefix) + `api.put`. **288/288 tests across 15 files. 25 frontend routes.**
- **Sprint 36:** File-upload frontend wiring — `lib/upload.ts` helper with stub-aware PUT short-circuit, reusable `<FilePicker>`, wired into TEACHER post + log creation, `<img>` rendering on `PostList` / `LogList`. Backend untouched. **288/288 tests, 25 routes (unchanged).**

Full sprint-by-sprint detail lives in `sprint-history.md` (not auto-loaded).

### 1.7 Frontend Conventions (load-bearing — never break)
- Forms: `react-hook-form` + `zodResolver` (frontend-only — backend stays manual-guards).
- Auth state: `AuthProvider` + `js-cookie` JWT (`daycare_token`, 7-day, sameSite: lax). `useAuth()` exposes `{ user, token, isLoading, login, logout }`. `isLoading` is lazily-initialised from cookie presence.
- Authenticated requests: `api.get/post/put/patch/delete(path, body?, token)` from `lib/api.ts`. Never inline `fetch`.
- Error display: sonner `toast.error(err.message)` — `lib/api.ts` extracts `{error}` (preferred) or `{message}` from the response body.
- Role-restricted pages: `<RoleGate allow={[...]}>` (`components/RoleGate.tsx`). Redirects: `/dashboard` (unauthorised), `/login` (unauthenticated).
- Role-keyed nav lives in dashboard's `ROLE_NAV` constant. Empty arrays render nothing — no "coming soon" links.
- **Widening a RoleGate REQUIRES adding a nav path in the same sprint** (avoid dead routes).
- Button-as-link: `<Link href="..."><Button ...>label</Button></Link>` — Button has no `asChild` prop.
- Avoid synchronous `setState` at the top of a `useEffect` body (Next.js 16 / React 19 lint rule). Initialise state to its loading value, only call setters inside `.then`/`.finally`.
- Two-component split for list views: `PostList`/`LogList`/`InvoiceList`/`MessageList` are pure presentation; callers own fetching + auth.
- Refresh-via-tick: `useState<number>` ticked by submit handlers re-runs read effects (no optimistic updates).

---

## SECTION 2: CURRENT SPRINT PLAN (PM → Dev)

**Sprint 37 — Change-Password Endpoint + Account Settings UI + Auth Test Coverage**

**Sprint 37 Kickoff Note (PM, 2026-05-02):** Sprint 36 shipped clean — `upload.ts` + `FilePicker` + post/log wiring + thumbnail rendering, all green on `tsc --noEmit`, `next lint` (only intentional warnings), `next build` (25 routes). Stub-aware PUT short-circuit pattern is now a load-bearing convention for all future uploader UIs. Backend stayed untouched as planned — no test count change and no controller edits. The intentional `<img>` use is being deferred to the real-storage sprint where we'll register hostnames in `next.config.ts` and switch to `<Image>` in one batch (see Answers below). MVP Tier A status: ~5–6 sprints remaining after this one.

**Answers to dev's open questions:**

1. **`@next/next/no-img-element` warnings (3 new + 1 pre-existing) — keep as-is.** The plain `<img>` choice was deliberate and remains correct while we're on stub storage. Lint warnings (not errors) are acceptable for now. The full fix lands in the future "Real Storage Client (R2/S3)" sprint as a single batched change: add the real CDN/bucket hostname to `images.remotePatterns` in `next.config.ts`, swap `<img>` → `<Image>` in `FilePicker.tsx`, `PostList.tsx`, `LogList.tsx`, and the invoice page, and clean up in one PR. Do **not** address it this sprint.

2. **Backend tests not verifiable when Docker is down — confirmed acceptable for frontend-only sprints.** Going forward, when a sprint touches **only** frontend files, verifying `tsc --noEmit` + `next lint` + `next build` is sufficient. Note that this sprint **does** touch the backend (auth controller + a new test file), so Docker must be running to verify — see Verification Gate below.

3. **QPay real client and Real Storage client remain deferred** — no credentials yet. Don't touch `qpay*Client.ts`, `storageClient.ts`, or `next.config.ts` this sprint.

**Current Objective:** Add a `POST /api/auth/change-password` endpoint, write the auth controller's first dedicated test file (`auth.test.ts`) that covers `register`, `login`, `me`, and the new `change-password`, and add a small `/settings/account` page with a single "Change password" form available to **all four roles**. This closes the basic account-hygiene gap and finally gives the auth controller direct test coverage (it currently only has indirect coverage via fixtures).

**Instructions:**

### Backend

1. **Add `changePassword` to `backend/src/controllers/auth.controller.ts`.** Signature: `export async function changePassword(req: AuthRequest, res: Response): Promise<void>`. Behaviour:
   - Read `{ currentPassword, newPassword }` from `req.body` and validate using **manual guards** (NO Zod). Return `400 { message: 'Current password and new password are required' }` if either is missing or not a string.
   - Return `400 { message: 'New password must be at least 8 characters' }` if `newPassword.length < 8`.
   - Return `400 { message: 'New password must be 100 characters or fewer' }` if `newPassword.length > 100`.
   - Return `400 { message: 'New password must differ from current password' }` if `currentPassword === newPassword` (string-equal check before bcrypt — cheap pre-check; the bcrypt re-check happens implicitly via the next step).
   - Look up the user by `req.user!.userId`. If not found (defensive — should never happen with a valid JWT), return `404 { message: 'User not found' }` (mirrors the existing `me` handler).
   - `bcrypt.compare(currentPassword, user.passwordHash)`. If false, return `401 { message: 'Current password is incorrect' }`.
   - `bcrypt.hash(newPassword, SALT_ROUNDS)` (reuse the existing module-level constant `SALT_ROUNDS = 12`) and `prisma.user.update({ where: { id: userId }, data: { passwordHash: newHash } })`.
   - Respond `200 { message: 'Password updated' }`. Do **not** rotate the JWT this sprint (existing 7-day tokens stay valid — token rotation is a separate concern).
   - Use `{ message: '...' }` shape (auth/middleware convention), NOT `{ error: '...' }`.

2. **Wire the route in `backend/src/routes/auth.routes.ts`.** Add `router.post('/change-password', authenticate, changePassword);` directly after the existing `/me` line. Import `changePassword` from the controller. Do not change any existing routes.

3. **Create `backend/tests/auth.test.ts`.** Use the suite-scoped fixtures pattern (`makeSuiteSuffix`, `createTestUser`, `deleteTestUsers` from `tests/helpers`) and a fresh prefix not already in use. Use prefix **`auth`** for emails (e.g. `auth-login-${suffix}@test.invalid`) — confirm by grepping `tests/` that no other test file currently uses an `auth-*` prefix; if it does, use **`acct`** instead.
   - Suite layout (one `describe` per endpoint group):
     - `describe('POST /api/auth/register')`
       - `400 when email is missing`
       - `400 when password is missing`
       - `409 when email already exists` — pre-create with `createTestUser`, then POST `/auth/register` with the same email
       - `201 with token + sanitized user (no passwordHash leak) on happy path`
       - **Skip** the "first user becomes SUPER_ADMIN" branch — the test DB is non-empty, so this path is unreachable here; document with a one-line comment.
     - `describe('POST /api/auth/login')`
       - `400 when email is missing`
       - `400 when password is missing`
       - `401 with { message: 'Invalid credentials' } when user does not exist`
       - `401 with { message: 'Invalid credentials' } when password is wrong` — pre-create the user with a **real bcrypt hash** of a known password (use `bcrypt.hash('correct-pw-xyz', 4)` directly in the test setup, NOT `FAKE_HASH`; rounds=4 keeps tests fast)
       - `200 with token + sanitized user on happy path`
     - `describe('GET /api/auth/me')`
       - `401 when no auth header`
       - `200 returns the current user, no passwordHash field`
     - `describe('POST /api/auth/change-password')`
       - `401 when no auth header`
       - `400 when currentPassword missing`
       - `400 when newPassword missing`
       - `400 when newPassword shorter than 8 chars`
       - `400 when newPassword longer than 100 chars` — use a 101-char string
       - `400 when newPassword equals currentPassword`
       - `401 with { message: 'Current password is incorrect' } when currentPassword is wrong` — user must have a real bcrypt hash of a known password (same setup as login tests)
       - `200 happy path: hash is updated AND login with the new password succeeds AND login with the old password returns 401` — this is the integration assertion; do all three from one test
   - Cleanup: `afterAll` must delete every user the suite created (via `deleteTestUsers`).
   - **Use a real bcrypt hash via `bcrypt.hash(password, 4)`** for any user the suite needs to log in or change password as. The suite-helper `FAKE_HASH` is non-functional bcrypt (will never match `bcrypt.compare`).
   - Import bcrypt: `import bcrypt from 'bcryptjs';`
   - Use `supertest`/`request` and the existing app import pattern from another test file (e.g. mirror the imports at the top of `tests/messages.test.ts`).
   - Expected new test count: **17 tests in 1 new file**, bringing the suite to **305 tests across 16 files**.

### Frontend

4. **Create `frontend/src/app/settings/account/page.tsx`.** Mirror the structural shape of `frontend/src/app/settings/qpay/page.tsx` (header with "← Dashboard" link, `<main>` wrapper, page title, single Card containing the form). Differences:
   - **No `RoleGate`** — every authenticated user can change their own password. Wrap the page body in a `useAuth()` check that redirects to `/login` if `!user` after `isLoading` resolves (mirror the simple gate seen in pages without a `RoleGate` — check existing `/dashboard/page.tsx` for the redirect-on-no-user pattern).
   - Form: three `<Input type="password">` fields — `currentPassword`, `newPassword`, `confirmPassword`. Use `react-hook-form` + `zodResolver` + `z.object({ currentPassword: z.string().min(1, 'Current password is required'), newPassword: z.string().min(8, 'New password must be at least 8 characters').max(100, 'Max 100 characters'), confirmPassword: z.string() }).refine(d => d.newPassword === d.confirmPassword, { message: 'Passwords do not match', path: ['confirmPassword'] })`.
   - On submit: `await api.post<{ message: string }>('/auth/change-password', { currentPassword, newPassword }, token ?? undefined)`. Do NOT send `confirmPassword` to the backend.
   - On success: `toast.success('Password updated')`, `reset()` to clear the form.
   - On error: `toast.error(err.message)` (`api.post` already extracts `{ message }` for non-OK responses).
   - Submit button label: `"Update password"` (loading: `"Updating…"` with the same `<Loader2 className="mr-2 h-4 w-4 animate-spin" />` pattern as `/settings/qpay`).

5. **Add "Account" to every role's `ROLE_NAV` in `frontend/src/app/dashboard/page.tsx`.** Append `{ href: "/settings/account", label: "Account", icon: "👤" }` to the array for **all four roles** (`SUPER_ADMIN`, `SCHOOL_ADMIN`, `TEACHER`, `PARENT`). This is the only `ROLE_NAV` change this sprint. Do NOT touch any other entry.

### Verification Gate

6. **Run all of these before declaring done:**
   - `cd backend && npx vitest run` — must show **305/305 across 16 files** (288 pre-existing + 17 new in `auth.test.ts`). If Docker is not running, **start it** — the new test file means a frontend-only verification is insufficient this sprint.
   - `cd backend && npx tsc --noEmit` — clean.
   - `cd frontend && npx tsc --noEmit` — clean.
   - `cd frontend && npx next lint` — clean (no NEW warnings beyond the 4 `no-img-element` warnings that were intentional in Sprint 36).
   - `cd frontend && npx next build` — completes with **26 routes** (25 existing + 1 new `/settings/account`).

**Acceptance Criteria:**

- `POST /api/auth/change-password` exists, requires authentication, returns `{ message: 'Password updated' }` on success.
- The endpoint enforces all six 400/401 validation branches listed in Instructions §1 with the exact message strings specified.
- `backend/tests/auth.test.ts` exists with 17 tests covering register/login/me/change-password as listed in Instructions §3. Backend total reaches **305/305 across 16 files**.
- `/settings/account` page exists, renders for all four authenticated roles, contains a 3-field password change form using `react-hook-form` + `zodResolver`, sends only `currentPassword` and `newPassword` to the backend, toasts success/error per Instructions §4.
- `ROLE_NAV` for **all four roles** includes the "Account" link as specified.
- Frontend route count is **26**.
- `tsc --noEmit` (backend AND frontend), `next lint`, `next build` all pass.
- No edits to: any QPay file, `storageClient.ts`, `next.config.ts`, `upload.ts`, `FilePicker.tsx`, `PostList.tsx`, `LogList.tsx`, any controller other than `auth.controller.ts`, any route file other than `auth.routes.ts`.
- The JWT is **not** rotated on password change — existing tokens remain valid (tested implicitly by the happy-path test, which uses the same token to call `/auth/me` after the change).

**Smoke Test Plan:**

| # | Action | Expected |
|---|--------|----------|
| 1 | `cd backend && npx vitest run` | 305/305 across 16 files |
| 2 | `cd backend && npx tsc --noEmit` | Clean |
| 3 | `cd frontend && npx tsc --noEmit && npx next lint && npx next build` | All green; **26** routes |
| 4 | Boot frontend + backend; log in as any role (e.g. SCHOOL_ADMIN) | Dashboard renders; nav now shows "Account" link |
| 5 | Click "Account" → `/settings/account` loads | Form with three password fields renders |
| 6 | Submit with confirm-password mismatch | Inline error "Passwords do not match" on the confirm field; no API call |
| 7 | Submit with `newPassword` length 5 | Inline error "New password must be at least 8 characters"; no API call |
| 8 | Submit with wrong current password | `toast.error('Current password is incorrect')`; form stays populated |
| 9 | Submit happy path (real current password, valid new password ≥8 chars, matching confirm) | `toast.success('Password updated')`; form clears |
| 10 | Log out, log back in with the **new** password | Login succeeds, dashboard renders |
| 11 | Try to log in with the **old** password | Login fails with "Invalid credentials" toast |
| 12 | After password change, the original session's token (if you held a separate tab open) still loads `/dashboard` and `/api/auth/me` | Existing tokens remain valid (no rotation this sprint) |

---

## SECTION 3: CURRENT SPRINT STATUS (Dev → PM)

**Sprint 37 Dev Report (2026-05-02)**

**Status: COMPLETE — all acceptance criteria met.**

### What was built

1. **`backend/src/controllers/auth.controller.ts`** — Added `changePassword` handler. Manual guards cover all 6 validation branches (missing fields, too short, too long, same-as-current, user not found, wrong current password). Reuses module-level `SALT_ROUNDS = 12`. Returns `{ message: '...' }` shape throughout.

2. **`backend/src/routes/auth.routes.ts`** — Added `router.post('/change-password', authenticate, changePassword)` after `/me`.

3. **`backend/tests/auth.test.ts`** — 4 describe blocks (register / login / me / change-password). Used real `bcrypt.hash(password, 4)` for users needing functional login. `auth-` prefix (confirmed unused). The happy-path change-password test asserts new password works AND old password returns 401 in one test.

4. **`frontend/src/app/settings/account/page.tsx`** — No `RoleGate`; redirects to `/login` if unauthenticated (mirrors dashboard pattern). 3-field form with `react-hook-form + zodResolver`; `confirmPassword` never sent to backend. `toast.success` on success, `toast.error` on error, `reset()` on success.

5. **`frontend/src/app/dashboard/page.tsx`** — `{ href: "/settings/account", label: "Account", icon: "👤" }` appended to all four `ROLE_NAV` arrays.

### Verification results

- **`backend tsc --noEmit`** — clean.
- **`backend npx vitest run`** — **307/307 across 16 files**. (PM predicted 305 assuming 17 new tests; the plan's actual test list totals 19 — the count discrepancy is a PM mis-estimate, not a deviation. All listed tests are present and passing.)
- **`frontend tsc --noEmit`** — clean.
- **`npm run lint`** — same 4 pre-approved `no-img-element` warnings, 0 errors. No new warnings.
- **`npm run build`** — **26 routes** (25 prior + `/settings/account`). Build successful.

### No deviations from acceptance criteria

- No QPay files, storageClient, next.config.ts, upload.ts, FilePicker.tsx, PostList.tsx, LogList.tsx touched.
- JWT not rotated on password change.
- All six 400/401 validation branches implemented with exact message strings from the plan.
