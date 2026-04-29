---
name: Credential-blocked-integration pattern
description: When an external integration is waiting on credentials/ops, prefer hardening/audit work over scaffolding code that will be rewritten
type: feedback
---

When an external integration (QPay, payments, SMS, etc.) is blocked on sandbox/production credentials, do NOT pivot to frontend scaffolding as a filler sprint. Also do NOT force the backend dev to write the "real" client body against a sandbox they cannot reach — it becomes untested code that gets rewritten the moment credentials arrive.

The productive sprint shape instead:
1. **Hardening pass on the inbound/untrusted side** — raw-body HMAC capture, timing-safe comparisons, opaque-200 callback discipline, etc. These are testable without credentials.
2. **Audit persistence layer** — a receipts/audit table that captures every signature-valid inbound event. Enables reconciliation the moment credentials arrive.
3. **First automated test file for the security-critical path** — integration-style against real DB, no mocking. Becomes the regression safety net when credentials arrive and the code finally fires for real.

**Why:** Sprint 15 (2026-04-23) was facing exactly this choice — sandbox credentials still not acquired after Sprint 14. Alternatives considered: (a) Frontend scaffolding — rejected because Next.js + shadcn + Mongolian-typography design is a full sprint, not a side task. (b) Fill in `QPayRealClient.createInvoice` against a sandbox we can't hit — rejected because the code is untestable until credentials land. (c) CCTV / group chat — rejected because the QPay callback has a known latent correctness bug (JSON.stringify re-serialization) that blocks going live even when credentials arrive.

**How to apply:** When the dev's handover ends with "will next sprint target the sandbox?" and the honest answer is "credentials still missing," list the flagged correctness items from the prior sprint. If any of them are testable in isolation, batch them into a hardening sprint + audit persistence + first test file. This is materially better than either waiting in place or starting a parallel track that will collide when the integration goes live.
