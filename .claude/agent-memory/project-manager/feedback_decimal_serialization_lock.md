---
name: Prisma Decimal trailing-zero serialization quirk
description: Decimal columns serialize as JSON strings with trailing zeros stripped — never assert/render trailing zeros raw
type: feedback
---

Prisma's Decimal-to-JSON serializer strips trailing zeros: `500.00` becomes `"500"`, `500.50` becomes `"500.5"`, `1000.05` stays `"1000.05"`.

**Why:** Sprint 31 dev surfaced this — a test asserting `'500.00'` would have failed without the heads-up; PM's plan example was wrong but the dev caught it and asserted current behavior instead of patching the controller. This is library behavior, not a bug.

**How to apply:**
- In test assertions involving `invoice.amount` or `payment.amount`: use values without trailing zeros (`'500.75'`, `'123.45'`, `'1000'`) so the exact-string comparison matches what comes out of Prisma. Never write `expect(...).toBe('500.00')`.
- In frontend rendering: ALWAYS pipe `amount` through `Number(raw).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })` (extracted as `formatAmount` in `frontend/src/lib/format.ts` from Sprint 32). Never display the raw API string directly — it would show "500" instead of "500.00" for whole-tugrik amounts.
- This is now documented in Section 1.4 of the project blueprint.
