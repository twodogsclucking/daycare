---
name: Sprint 25 parent-link-code workflow plan
description: Bundled backend hardening + RBAC widening + first UI slice for parent-link-code workflow; first sprint to mix backend + frontend in one focused scope since Sprint 18
type: project
---

Sprint 25 (planned 2026-04-26) ships the parent-link-code workflow end-to-end: backend RBAC widening (TEACHER → SCHOOL_ADMIN+TEACHER on `POST /api/parent-links/generate`), 4 small `createLinkCode` shape edits with one 404-over-403 conversion, new `parentLinks.test.ts` (16 tests, 2 describes), Card appended to existing student detail page (3-state: linked / pre-generate / generated), new PARENT `/redeem` page, +1 `ROLE_NAV.PARENT` entry.

**Why:** The dev's open-question framing assumed SCHOOL_ADMIN already had backend access to generate codes — but `parentLink.routes.ts` was TEACHER-only. The frontend slice needs a non-empty role with existing nav (SCHOOL_ADMIN) to be exerciseable; TEACHER nav doesn't exist. Bundling the small backend widening with the frontend lets one sprint deliver an end-to-end workflow without scaffolding a full TEACHER nav.

**How to apply:** When the next dev's open question proposes a frontend slice on top of an unhardened or RBAC-mismatched backend, verify the actual route/controller before planning. Bundle minimal backend changes (1 route line, ≤5 controller edits) with the frontend slice when the bundle stays focused (≤7 deliverables). Keep the same alternation otherwise — only bundle when the unblocking is small and the workflow is one-shot.

**Carve-out logged:** `redeemLinkCode`'s 400 stays `{ message }` while `createLinkCode`'s 400 becomes `{ error }` — the dev was given explicit "do NOT harmonize this" risk note. Future controller-hardening sprints should expect occasional carve-outs documented inline rather than a blanket sweep.

**Pattern hit:** `userAdminsStudentSchool` and `userTeachesStudent` already existed in `lib/ownership.ts` from Sprint 13 / earlier — no new helper extraction needed. YAGNI satisfied; the new branch uses both helpers inline. This is the same as Sprint 22's reuse-don't-extract decision for the class ownership pair.
