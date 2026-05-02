---
name: Sprint numbering anomaly 2026-04-23
description: User's prompt sprint-numbering disagrees with the Unified Project State file; trust the file and escalate mismatches
type: project
---

User prompts may describe sprint numbering slightly off from what the Unified Project State file records. As of 2026-04-23, the user's kickoff prompt labeled Invoice CRUD as "Sprint 12" and asked me to check Section 3 for "Sprint 13" — but the file has Sprint 12 = Messaging (reported complete in Section 3) and Sprint 13 = Invoice CRUD (planned in Section 2, not yet implemented — confirmed by the absence of `backend/src/controllers/invoice.controller.ts`, `backend/src/lib/pageParam.ts`, `backend/src/types/qpay.ts`, and `backend/src/routes/invoice.routes.ts`).

**Why:** The file is authoritative — it is the artifact the dev actually reads. User prompt summaries can drift out of date between sessions. Silently overwriting Section 2 with a "next sprint" plan when the previous plan has not yet been executed destroys work.

**How to apply:** Before overwriting Section 2, verify Section 3 contains a completion report that matches Section 2's current plan. If they mismatch (Section 3 reports an older sprint than Section 2 plans), stop and escalate to the user rather than overwriting. Always cross-check plans against the actual filesystem: grep for the controller/routes files the plan instructs the dev to create. If they are absent, the sprint was not executed, regardless of what the user says.

**Variant — Section 3 holds a PM handoff note instead of a dev report (seen 2026-05-01, Sprint 34):** When a planning turn fires without a preceding dev turn, Section 3 will still contain the previous PM handoff note. The signal is unambiguous: Section 3 starts with "PM Handoff Note" rather than a status/files-changed/tests-run report. In this case do NOT advance the sprint number — re-issue the existing Section 2 plan, refresh its kickoff note to acknowledge the replan, and write a new Section 3 PM handoff note. Verify the plan's "Confirmed backend reality" facts still hold against the working tree before re-issuing (file existence, route registration, test counts). Tell the user explicitly that no work happened and the sprint is being re-issued, not advanced.
