---
name: payment.controller.ts does not exist
description: Recurring dev-report misread — there is no standalone payment controller; payment data lives in invoice + qpayCallback controllers
type: project
---

`backend/src/controllers/payment.controller.ts` does NOT exist. The dev has flagged "payment.controller.ts" as untested across multiple sprint reports (28, 29, 30) — this is a misread.

Payment data flows through:
- `invoice.controller.ts:listInvoicePayments` — covered by `tests/invoicePayments.test.ts` (Sprint 17)
- `qpayCallback.controller.ts` — covered by `tests/qpayCallback.test.ts` (Sprint 15)

**Why:** The schema has a `Payment` model but the writes happen inside the QPay callback handler, not a dedicated controller. There is no Payment CRUD surface to test as its own controller.

**How to apply:** When the dev's open questions mention "payment.controller.ts" tests, explicitly tell them in the kickoff note that this controller does not exist and stop them from looking. Do not scope a payment-controller test sprint.
