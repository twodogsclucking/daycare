---
name: Route count arithmetic — count new files, not gate widenings
description: Sprint plan route-delta should be stated as "+N new routes" (count of new page.tsx files), not "X → Y" arithmetic
type: feedback
---

When a sprint widens an existing RoleGate in place (no new file added), the route count does NOT change. State route deltas in the plan as `+N new routes` not `21 → 23`.

**Why:** Sprint 32 plan said "21 → 23 (+2 routes)" but only one file was added (`/invoices/new`); the other "added" route was a gate widening on an existing `/invoices` page. The dev's report flagged this as a PM arithmetic error and asked whether work was missed. Work wasn't missed — the count was wrong because gate-widening doesn't create routes.

**How to apply:**
- In sprint plans, only count NEW `app/**/page.tsx` files in the route delta.
- Use phrasing like "+2 new routes" or "+1 new route" — not "21 → 23".
- For pages that gain new role gates without a new file, list them under "files changed" or "gate widenings", separately from the route-delta.
- Smoke Test Plan can still cite the absolute target count (e.g., "Success, 23 user-facing routes") for the dev to verify against `npm run build`.
- The dev verification table compares against `npm run build` output, which counts page files.
