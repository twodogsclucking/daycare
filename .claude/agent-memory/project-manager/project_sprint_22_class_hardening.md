---
name: Sprint 22 class controller hardening 2026-04-25
description: Backend-only sprint hardening class.controller.ts + first classes.test.ts, modelled exactly on Sprint 20 (schools)
type: project
---

Sprint 22 mirrors Sprint 20's shape on the next controller. Plan written 2026-04-25.

**Why:** After Sprint 21 shipped the SCHOOL_ADMIN Classes frontend (working against `lib/api.ts` dual-shape extractor), the underlying `class.controller.ts` still has `{ message }` domain errors and 403 cross-tenant ownership-leaks. Pay down before more frontend stacks on top.

**How to apply:** When the next backend hardening sprint lands (student/invoice/upload/post/log/message/parentLink/qpayConfig), repeat this exact shape: surgical line edits + new integration test file using `tests/helpers`. Two intentional 403s remain in the class controller (POST "do not manage this school", PATCH "teachers may only update cctvUrl") — those are action-forbidden against known targets, not existence-leaks. Use the same judgement on the next controller: only convert 403→404 when the 403 leaks the existence of a resource the caller has no business knowing about.

**Scope decisions worth remembering:**
- 4 test users in `classes.test.ts` (no SUPER_ADMIN). Sprint 20 set the precedent — SCHOOL_ADMIN paths and route-layer RBAC are enough; SUPER_ADMIN cross-tenant only added later if a real bug surfaces it.
- Test school created via direct `prisma.school.create`, not POST /api/schools (no SUPER_ADMIN seeded).
- 20 tests exactly: 6 POST + 3 GET-list + 4 GET-detail + 4 PATCH + 3 DELETE.
- The PATCH-by-unassigned-TEACHER → 404 case is the load-bearing 404-over-403 lock test.
