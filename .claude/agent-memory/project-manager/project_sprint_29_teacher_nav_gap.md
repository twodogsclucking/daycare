---
name: Sprint 29 TEACHER navigation gap 2026-04-28
description: Frontend-only sprint closing the TEACHER nav gap introduced by Sprint 28's RoleGate widening on /classes/[id]
type: project
---

Sprint 29 closes the TEACHER navigation gap. Sprint 28 widened `RoleGate` on `/classes/[id]` to include TEACHER but added no path TO it from the UI.

**Why:** Sprint 28 made TEACHER write-side posts work, but TEACHER had no dashboard nav for Classes and no link from `/my-students` student cards to `/classes/[id]`. Backend already supports TEACHER on `GET /api/classes` (filters to own classes via `where: { teacherId: userId }`).

**How to apply:** Three small frontend edits — (1) add "Classes" to TEACHER `ROLE_NAV` in dashboard, (2) widen `/classes` page `RoleGate` from `["SCHOOL_ADMIN"]` to `["SCHOOL_ADMIN", "TEACHER"]` and hide the "+ New class" button for non-admins, (3) add "View class" link on each card in `/my-students`. No backend changes. No new routes.

**Pattern lock-in:** When a sprint widens a role's access to a route via `RoleGate`, the SAME sprint must also add at least one navigation path TO that route — either dashboard nav, list-page link, or related-detail link. Don't ship "open the gate but hide the door."
