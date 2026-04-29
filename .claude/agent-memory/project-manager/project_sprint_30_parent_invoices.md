---
name: Sprint 30 PARENT invoice read flow 2026-04-29
description: PARENT-facing /invoices list + /invoices/[id] detail; pure-frontend slice on already-tested backend; deferred 4+ sprints
type: project
---

Sprint 30 lands the PARENT invoice read flow that has been deferred since Sprint 16/17 finished the backend.

**Why:** PARENT was the last role with a tested backend surface and zero frontend reach. `invoice.controller.ts` `listInvoices` and `getInvoice` PARENT branches are covered by `invoicesListByRole.test.ts` (Sprint 17) and `invoicePayments.test.ts`. Backend filter is `where: { student: { parentId: userId } }`. No backend work needed.

**How to apply:**
- Two new routes: `/invoices` (PARENT-only list, supports `?studentId=` and pass-through `?status=`), `/invoices/[id]` (PARENT-only detail, six-field Card).
- One new pure component `InvoiceList` (mirrors `LogList`/`PostList` pattern: no fetching, named `Item` interface export, `amount: string`).
- Two existing-file edits: third entry on `ROLE_NAV.PARENT` (icon 💳 to match dashboard placeholder), and a "View invoices" outline button in the existing `mt-4` div on `/children/[id]`.
- Final route count = 21 (was 19).
- Read-only — no Pay button, no QR, no payments fetch (`/invoices/:id/payments` is SCHOOL_ADMIN-only).
- `formatAmount` / `formatDate` duplicated inline in two callers — YAGNI; extract on third.
- `useSearchParams()` may need `<Suspense>` at build; detail page does not (uses `use(params)`).

**Carries forward Sprint 29's locked convention:** widened-or-new RoleGate must have at least one nav path in the same sprint. Done here via dashboard tile + contextual link from `/children/[id]`.
