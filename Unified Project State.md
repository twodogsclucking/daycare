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

*(Sprint 35 complete — awaiting PM planning for the next sprint.)*

---

## SECTION 3: CURRENT SPRINT STATUS (Dev → PM)

**Maintenance Note (PM, 2026-05-02):** Context-file cleanup pass — no code changes this turn.

- Section 1.6 condensed from 31 line-by-line sprint entries to a 6-line summary; full detail still lives in `sprint-history.md`.
- HOW TO USE block tightened (~50% shorter).
- `frontend/AGENTS.md` merged into `frontend/CLAUDE.md` (CLAUDE.md is auto-loaded by Claude Code; the `@AGENTS.md` indirection added a hop with no benefit).
- Empty `frontend/.claude/agent-memory/` tree removed (never used; backend memory lives at root and `backend/.claude/`).
- Stale `.tmp_section_2_3.md` (44 KB) deleted from working tree.
- Project-manager `MEMORY.md` index trimmed (sprint-specific entries that are now captured in `sprint-history.md` removed; load-bearing convention/lock entries retained).
- `settings.local.json` permissions allowlist trimmed of one-off `awk` recipes from prior PM operations.

**Sprint 35 dev report has been moved to `sprint-history.md`.** Sprint 35 closed clean: 288/288 tests across 15 files; 25 frontend routes; `tsc + lint + build` all green; no open questions.

**Next PM turn:** plan Sprint 36 normally.
