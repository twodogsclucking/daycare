---
name: Combined 404-over-403 error strings
description: When 404-over-403 is applied, the SAME error body is used for "doesn't exist" and "no claim" cases
type: project
---

Tests for endpoints with the 404-over-403 convention must assert the SAME `{ error: 'X not found' }` body in both branches:
- the resource genuinely does not exist, AND
- the resource exists but the caller has no claim on it.

**Why:** This is a deliberate existence-leak prevention. If the bodies differ, an attacker can probe whether an id exists by comparing responses. `studentLog.controller.ts`, `parentLink.controller.ts`, `student.controller.ts`, `class.controller.ts`, `school.controller.ts`, and `post.controller.ts` all follow this pattern.

**How to apply:** When writing test sprint plans for new test files, every cross-tenant ownership test should assert exactly `expect(res.status).toBe(404)` and `expect(res.body).toEqual({ error: '<Resource> not found' })` — same body for both the genuine-404 case and the cross-tenant-disguised-404 case.
