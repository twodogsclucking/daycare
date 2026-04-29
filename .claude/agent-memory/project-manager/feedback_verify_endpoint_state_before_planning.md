---
name: Verify endpoint state before planning "new endpoint" tasks
description: Read the controller before scoping a sprint as "add endpoint X" — endpoints often already exist, the real gap is hardening + tests
type: feedback
---

When a sprint deliverable looks like "add endpoint X for new feature Y", grep the controller and routes file BEFORE writing the plan. Endpoints frequently already exist from earlier sprints; the real gap is convention-drift hardening + missing test coverage, not new endpoint code.

**Why:** During Sprint 20 planning I almost wrote "add `PATCH /api/schools/:id` for school edit" — but the endpoint already existed (shipped in Sprints 1-6 era as basic CRUD). What was actually missing:
- Section 1.5 convention compliance (`{ error }` not `{ message }` for domain errors)
- 404-over-403 for ownership-leak prevention
- ANY integration tests for the schools controller

Catching this before the dev started saved a "this is already there" loop and reframed the sprint correctly as **hardening + test coverage** instead of **new endpoint** — different scope, different acceptance criteria, different risk profile.

**How to apply:** When the dev's open questions mention "edit/delete/update X" or any verb-noun action on an existing resource, run a quick `grep -n "router\." backend/src/routes/<resource>.routes.ts` and `grep -n "^export async function" backend/src/controllers/<resource>.controller.ts` to inventory what already exists. Even routes/controllers that look new often have older basic CRUD. The right deliverable is usually "harden + test the existing surface" not "build the missing endpoint."

This pairs with the [pure-test-coverage sprint pattern](feedback_test_coverage_sprints.md): if the existing endpoints have no tests AND have convention drift, the tests-pass-while-fixing-drift sprint shape is the right answer.
