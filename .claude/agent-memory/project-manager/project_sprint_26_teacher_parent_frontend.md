---
name: Sprint 26 TEACHER + PARENT frontend slices 2026-04-27
description: Pure frontend sprint bundling two role slices + 3 small wins; zero backend changes; established the "two thin pages > one over-conditional page" rule
type: project
---

Sprint 26 (2026-04-27) bundles TEACHER + PARENT frontend slices in one sprint because both reuse the already-shipped role-filtered `GET /api/students` endpoint with zero backend work. Three small wins ride along: copy-to-clipboard, student-name on redeem success, "View my children" CTA.

**Why:** TEACHER had `[]` dashboard nav; PARENT had only `/redeem`. Both backend filters already existed (verified pre-planning by reading `student.controller.ts` lines 60–71). One sprint covers both because each slice is genuinely small (one new list page + one nav entry per role).

**How to apply:**
- Pure-frontend sprints with verified existing endpoints can bundle multiple role slices safely. Backend-touching sprints must stay focused (one controller per sprint per the existing convention).
- New rule established: when a shared detail page (`/students/[id]`) has role-specific content (Generate-code Card has no PARENT meaning), prefer two thin pages (`/students/[id]` for SCHOOL_ADMIN+TEACHER, `/children/[id]` for PARENT) over one over-conditional page. Two pages = clearer RoleGate, simpler diffs, no conditional-render branches inside the JSX.
- Role-aware breadcrumb pattern locked: compute `backHref`/`backLabel` from `user?.role` near the top of the content function, then reference both in the breadcrumb `<Link>` JSX. Used when one page is shared across roles whose list pages differ.
- `StudentItem` interface is duplicated across three list pages (`/students`, `/my-students`, `/children`) — explicitly accepted because divergence risk is low (all three feed off the same endpoint shape) and trivial duplication beats premature abstraction. Extract only if a fourth caller appears or shapes diverge.
