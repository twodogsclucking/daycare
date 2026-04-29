---
name: Unified Project State file location and format
description: Where the single source of truth lives and how it is structured
type: reference
---

The Unified Project State lives at `C:\Users\monba\Desktop\WIP\Daycare\Unified Project State.md`. It has three sections:

- **Section 1** — Project Blueprint (owned by PM, read-only for Developer). Contains overview, stack, roles, Prisma schema draft, design system.
- **Section 2** — Active Sprint & Instructions (PM → Developer). Current Objective, numbered Instructions, Acceptance Criteria, Technical Constraints, and optionally a Smoke Test Plan table.
- **Section 3** — Developer Report & Blockers (Developer → PM). Status, Work Completed, Dev Note for PM, Smoke Test Results table, Current Blockers, Questions for PM.

On sprint handover: rewrite Section 2 with the new sprint and reset Section 3 to a pending skeleton. Preserve Section 1 verbatim unless project scope genuinely changes.
