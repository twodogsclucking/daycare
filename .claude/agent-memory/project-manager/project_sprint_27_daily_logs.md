---
name: Sprint 27 daily logs bundled sprint 2026-04-27
description: Bundled backend test coverage + TEACHER write UI + PARENT read UI in one focused sprint; validates "harden-via-tests then ship UI" pattern when controller is already clean
type: project
---

Sprint 27 (2026-04-27) bundles three things in one sprint: (1) new `backend/tests/studentLogs.test.ts` to close the controller's test-coverage gap, (2) TEACHER "Add log entry" Card on `/students/[id]`, (3) PARENT "Recent logs" section on `/children/[id]`.

**Why bundled:** PM verified `studentLog.controller.ts` is already conventionally clean (`{ error }` shapes, 404-over-403 ownership, explicit selects, parsePageParam, combined-error 404 strings to prevent existence leaks). Because no controller edits are needed, the test file can land alongside the UI work in one sprint without violating the "one controller per sprint" rule. The test file locks the contract; the UI rides on top.

**How to apply:**
- "Harden-via-tests + ship UI" is a valid sprint shape ONLY when the controller is already clean. If hardening would require controller edits, split into two sprints (test+harden first, UI next) per the established Sprint 22/24 pattern.
- When introducing the first reusable UI component for a domain (here: `LogList`), justify the extraction in the plan ("Sprint 28 will reuse it for TEACHER read-side"). YAGNI third-caller rule still applies for backend helpers; for frontend presentational components the threshold is lower because TS prop contracts make divergence cheap.
- Native `<select>` and `<textarea>` continue to be preferred over shadcn `Select` / radix primitives unless a real UX need (typeahead, multi-select, etc.) appears. Tailwind classes mirroring the existing `Input` look are sufficient for parity.
- Combined-error 404 strings (same body whether resource doesn't exist OR caller has no claim) are deliberate for existence-leak prevention. Tests must NOT distinguish those cases by body text — assert exactly `{ error: 'Student not found' }` for both.
- Route layout note for future PMs: log create/delete is mounted at `/api/student-logs` (with hyphen, studentId in body); log list is mounted at `/api/students/:id/logs` (studentId in path). Two different route files. Don't unify them — the asymmetry exists because list is naturally student-scoped while create takes studentId as data.
