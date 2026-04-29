---
name: Frontend pivot decision (2026-04-24)
description: User approved 1-2 more backend sprints then frontend start; file upload service is the critical prerequisite
type: project
---

User decided on 2026-04-24: do 1-2 more backend sprints, then pivot to frontend.

**Why:** Backend surface area is largely sufficient for MVP. Remaining critical-path backend work is narrow. Frontend work will surface real gaps faster than continued backend speculation. QPay real client stays deferred until production credentials arrive — no point building untestable integration code.

**How to apply:**
- Sprint N+1 (most likely next): File upload service. R2/S3 signed URL generation, upload controller, upload record model, RBAC on download. Every frontend feature (child photos, announcement images, profile avatars, document attachments) depends on this — cannot start frontend without it.
- Sprint N+2 (conditional): Only if a real gap emerges during Sprint N+1 or from retrospective. Candidates: notification preferences/read receipts polish, export endpoints (CSV/PDF for reports), search/filter endpoints the frontend will need. Do NOT preemptively plan this — decide after Sprint N+1 retro.
- After those: frontend sprint 1 (scaffolding, auth flow, shell layout).
- QPay real client: remains deferred. Do not plan until credentials land.
- Do not drift into "one more backend thing" past sprint N+2 unless a hard blocker surfaces. The pivot is the plan.
