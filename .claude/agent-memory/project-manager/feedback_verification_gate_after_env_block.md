---
name: Verification gate as first task when previous sprint was env-blocked
description: When prior sprint shipped code but couldn't run tests (DB down, creds missing), make verification the first task of the next sprint with a hard stop
type: feedback
---

When the previous sprint's dev report says "code is correct per tsc but I couldn't run vitest because [environmental issue]", the next sprint MUST start with a verification gate task that runs the missed tests against a fixed environment, with explicit stop-and-diagnose instructions if anything fails.

**Why:** Sprint 22 shipped class controller hardening + 20 new tests, all `tsc` clean, but vitest never executed because Postgres wasn't running. Without a verification gate at the top of Sprint 23, the dev would build students-frontend on top of a class controller that might silently have a real regression, and any failure would surface much later as a confusing user-facing bug. Same risk applies to any "passes static checks but I couldn't run dynamic checks" report — auth tokens missing, third-party stub broken, migration not applied, etc.

**How to apply:**
- Make the verification a numbered task (Task 0 or Task 1), not a footnote.
- Specify exact command, exact expected outcome (test count, exit code), and exact stop conditions.
- Forbid feature work until the gate passes — even "in parallel while diagnosing" is wrong, because the regression might be in the surface the new feature consumes.
- If the gate fails, the dev writes a stop-and-report dev report explaining what was diagnosed; PM re-plans the sprint around the regression.
- This is distinct from routine smoke testing: a verification gate exists specifically because the prior sprint left dynamic test coverage unverified, not as a general-purpose health check.
