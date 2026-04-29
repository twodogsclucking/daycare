---
name: Stub-first pattern for credential-blocked external integrations
description: When an integration depends on credentials we don't have yet, ship the stub + factory and defer real implementation
type: feedback
---

For any external integration whose go-live blocks on credentials we don't yet have (QPay sandbox, R2/S3, future SMS provider, etc.), ship the **stub-first pattern** and defer the real client to a later sprint that runs only when creds land.

**Why:** Sprint 14 (QPay) and Sprint 18 (storage) both validate this shape. The stub is deterministic and lets us test every consumer end-to-end without network. Building real-client code against unreachable services produces untestable code that rots until credentials arrive — and by then the surrounding code has changed and the real client doesn't fit. Stubs are not throwaway: they remain the dev/test default forever.

**How to apply:** When planning a sprint that introduces an external integration:
1. Interface lives in `backend/src/types/<service>.ts` — input args type, result type, the `Client` interface.
2. Implementations live in `backend/src/services/<service>Client.ts` — `<Service>StubClient`, `<Service>RealClient`, both implementing the interface.
3. Real client's methods throw `Error('<Service>RealClient.<method> not implemented — unblocked by <credential type> acquisition')` — exact phrasing pattern, not paraphrased.
4. Factory `get<Service>Client()` reads `process.env['<SERVICE>_MODE']` (default `'stub'`); validates mode and throws on bogus values.
5. Tests rely on the stub default. Never set `<SERVICE>_MODE=real` in test setup — it would crash.
6. Stub outputs must be deterministic-by-input where possible, but include a per-call random component if the real service does (e.g. presigned URL keys). Tests assert shape via regex, not equality.
7. Comment block at the top of the service file lists every env var the file reads, with one-line purpose for each.

This pattern is now established across QPay (Sprint 14) and Storage (Sprint 18). Any future integration (SMS, push, email) should follow it without re-debating the shape.
