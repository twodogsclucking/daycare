---
name: Test file suffix-prefix scheme prevents email collisions across parallel runs
description: Each test file uses a unique short prefix on user labels (e.g. msg-, invwr-, plc-) so emails never collide across files
type: project
---

Backend tests use `makeSuiteSuffix()` once per file plus a short label prefix per user (`createTestUser({ label: 'msg-teacher', ... })`). The combined email is `${label}-${suffix}@test.invalid`.

**Why:** Vitest runs test files in parallel by default. If two files both used `label: 'teacher'` the emails would only differ by suffix — collision-free in theory, but the prefix makes failure diagnostics readable and prevents anyone from accidentally using a bare label.

**Prefixes already in use** (do not collide when planning new test files):
- `plc` — parentLinks.test.ts
- `slog` — studentLogs.test.ts
- `invlist` — invoicesListByRole.test.ts
- `inv` — older invoice tests (invoicesList, invoicePayments)
- `cls` — classes.test.ts
- `stu` — students.test.ts
- `sch` — schools.test.ts
- `up` — upload.test.ts
- `qp` — qpayCallback.test.ts
- `posts` — posts.test.ts

**How to apply:** When planning a new backend test file, assign a fresh 2–6 char prefix in the sprint plan and note it in the acceptance criteria. List it here once it lands.
