---
name: Sprint 21 SCHOOL_ADMIN classes frontend slice (2026-04-25)
description: Sprint 21 ships the second frontend slice — SCHOOL_ADMIN classes list/create/detail — built as direct clones of Sprint 19 schools pages
type: project
---

Sprint 21 is the second frontend feature slice, modelled exactly on Sprint 19's SUPER_ADMIN Schools workflow. Five new files (1 hook + 3 pages) plus one one-line dashboard nav edit.

**Why:** Pattern proved by Sprint 19 (RoleGate + react-hook-form + zod + sonner toasts + button-as-link). Class controller drift (`{ message }` domain errors, 403 ownership-leaks) is intentionally deferred to a Sprint 22-shaped backend hardening sprint that uses the now-shipped `tests/helpers/` layer.

**How to apply:**
- When future SCHOOL_ADMIN/TEACHER/PARENT slices land, clone the Sprint 19/21 page structure rather than inventing new patterns.
- The `useMySchool` hook introduced this sprint resolves the SCHOOL_ADMIN's owned school via `GET /api/schools` (controller already filters by role). It will be reused by every SCHOOL_ADMIN form that needs `schoolId`.
- After Sprint 21 ships, evaluate Sprint 22 between: (a) backend class controller hardening + tests (Sprint 20 shape), or (b) next frontend slice (SCHOOL_ADMIN students, which depends on Class). Prefer (a) so we don't keep stacking frontend on top of unhardened backend.
- When the third consumer of an inline-defined frontend type appears (currently `School` is in 2 places; `ClassItem` will be in 1), extract to `frontend/src/types/<resource>.ts` (YAGNI rule = third caller).
