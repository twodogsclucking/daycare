---
name: File upload service planned for Sprint 18 (2026-04-25)
description: Sprint 18 ships file upload as stub-first mirroring QPay; integration with Post.imageUrl/Log.photoUrl deferred
type: project
---

Sprint 18 is the file upload service — last backend sprint before frontend pivot.

**Why:** User decided 2026-04-24 to pivot to frontend after 1-2 more backend sprints. Frontend cannot start without upload (post images, log photos, avatars all block on it). Sprint 18 is sprint N+1 of that decision.

**How to apply:**
- Stub-first pattern mirrors QPay exactly (Sprint 14 was the template). Interface in `types/storage.ts`, stub + real in `services/storageClient.ts`, factory `getStorageClient()` reads `STORAGE_MODE` env (default `'stub'`). Real client throws "not implemented — credential acquisition" placeholder. **No npm deps for `@aws-sdk/*` this sprint** — that lands when R2/S3 creds arrive.
- New `Upload` model + `UploadStatus` enum, owner-scoped, `storageKey` unique. 4 endpoints under `/api/uploads`: presign, complete, get, list. All authenticated, no role restriction (any role can upload).
- Wiring `Upload.id` into `Post.imageUrl`/`Log.photoUrl` is **explicitly out of scope** — those columns stay raw `String?`. The integration contract is a frontend-driven decision for a later sprint (Sprint 19+).
- 10MB max, allowed mimes are jpeg/png/webp/pdf. If frontend needs more later, expand the allowlist — don't speculate.
- 5th test file (`upload.test.ts`) crosses the third-caller YAGNI threshold for shared fixture helpers, but extraction is **deferred** because doing it in the same sprint that adds the fifth file doubles bug surface. Sprint 19 candidate.
- After Sprint 18, plan **frontend sprint 1** (scaffolding, auth flow, shell layout) unless a hard blocker surfaces. Do not drift into another backend sprint without explicit user direction.
