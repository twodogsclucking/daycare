---
name: Sprint 23 SCHOOL_ADMIN students frontend 2026-04-25
description: Third frontend slice (students UI) cloned from Sprint 21 classes; Task 0 vitest verification gate first; student API has no nested school or parent objects
type: project
---

Sprint 23 ships SCHOOL_ADMIN students UI: 3 pages under `frontend/src/app/students/` cloned from Sprint 21 classes pattern, plus dashboard nav append. Backend `student.controller.ts` left unhardened (deferred to Sprint 24, same pattern as Sprint 22).

**Why:** Classes is live and hardened; students is the next user-facing slice in the SCHOOL_ADMIN onboarding flow (parents depend on students). Continuing the Sprint 19/21 alternation pattern (frontend slice → backend hardening of the surface it consumed).

**How to apply:**
- Sprint 23 starts with a hard verification gate (Task 0): run `npx vitest run` from `backend/` with Docker up, confirm 86 tests pass across 7 files. If anything fails, stop and diagnose. The Sprint 22 dev report flagged this as open question #1 — Docker was down during their session.
- Student API quirks (read from source — `backend/src/controllers/student.controller.ts` lines 76–99): list response gives `class: {id, name}` only; detail gives `class: {id, name, schoolId, teacherId}`. There is NO nested `school` object and NO `parent` object — only `parentId` as raw string-or-null. Frontend must type its interfaces against actual response shape, not assumed.
- The `?classId=` query param on `GET /api/students` is silently ignored for SCHOOL_ADMIN role (filter is by school server-side). Don't build UI that depends on it.
- Native HTML `<select>` for classId picker — no Combobox/cmdk dependency. Styled with Tailwind to match Input.
- Sprint 24 lined up: harden `student.controller.ts` + write `students.test.ts`. Same surgical pattern as Sprint 22 on classes.
