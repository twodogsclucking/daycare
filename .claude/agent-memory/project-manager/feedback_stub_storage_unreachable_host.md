---
name: Stub storage URLs use an unreachable host
description: storageClient stub returns https://stub-storage.local URLs; any frontend uploader must short-circuit the PUT in stub mode
type: feedback
---

`StorageStubClient.presignUpload` returns `uploadUrl: https://stub-storage.local/PUT/...` and `publicUrl: https://stub-storage.local/GET/...`. The host is not resolvable — actually attempting `fetch(uploadUrl, { method: 'PUT', body: file })` produces a confusing `TypeError: fetch failed` and breaks every smoke test until real S3/R2 is wired.

**Why:** The stub deliberately does not stand up an HTTP listener — it exists only to let the presign + complete + DB rows flow without ops setup. `STORAGE_MODE=stub` is the default in dev/test/smoke per the comment at the top of `storageClient.ts`.

**How to apply:** Any sprint that adds a frontend upload helper or any new caller of `/api/uploads/presign` MUST detect `uploadUrl.startsWith('https://stub-storage.local/')` and skip the PUT. The presign and complete calls are real; only the object-storage PUT is stubbed. Mirror this rule the day a real `StorageRealClient` lands — at that point the publicUrl will be a real host and the short-circuit becomes a no-op.
