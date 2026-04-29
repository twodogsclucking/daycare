---
name: Pure-test-coverage sprints are legitimate
description: When shipped code is missing tests, plan a controller-touching-zero sprint rather than accumulating untested code
type: feedback
---

When a recent sprint ships production code without integration tests (Sprint 16 shipped `GET /api/invoices/:id/payments` with no tests; `GET /api/invoices` per-role had shipped much earlier and was never tested), the right next-sprint shape is a pure test-coverage sprint with an explicit "do not edit any controller" rule.

**Why:** Untested paths rot — if you keep building on top, by the time you need to refactor you no longer remember the exact behaviours and you can't change anything safely. Catching it after one sprint is cheap; catching it after four sprints is expensive. Also: the dev's own Sprint 17 candidates list flagged missing tests as the top two items, so they recognised the gap too.

**How to apply:** If the dev's completion report surfaces "tests intentionally out of scope" for an endpoint that shipped, prioritise a test-coverage sprint. Be explicit that no controller/route/helper edits are allowed — it's very easy for a test-writing sprint to drift into "while I was in there I refactored X." Add a rule in the sprint plan that editing files under `src/` means you've drifted. Also use test-writing sprints to document behavioural inconsistencies the dev notices while writing asserts (different error strings, different pagination shapes across sibling endpoints) — catalog them in the dev report for a future normalisation sprint, but do NOT fix them in the test sprint.
