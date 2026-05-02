---
name: Defer lint-warning fixes to the sprint that fixes the root cause
description: When a sprint plan intentionally accepts a lint warning to avoid premature config changes, batch the fix into the future sprint where the underlying constraint goes away
type: feedback
---

When a sprint introduces a lint warning intentionally (e.g. `<img>` over `<Image>` because the storage host can't be registered yet in `next.config.ts`), do NOT try to chase the warning to zero in a follow-up sprint. Batch the fix into whichever future sprint removes the underlying constraint (e.g. the Real Storage R2/S3 sprint registers the real CDN hostname AND swaps `<img>` → `<Image>` in one PR).

**Why:** Sprint 36 introduced 3 `@next/next/no-img-element` warnings to avoid registering the unreachable `stub-storage.local` host in `next.config.ts`. Fixing the warnings now would mean adding fake hostnames or component swaps that will need re-doing when real storage lands. One bigger batched change is cleaner than two churny ones.

**How to apply:** When a dev flags lint warnings as "intentional per sprint plan", confirm in the next sprint's Answers section that they should stay, and name the future sprint where they get cleaned up. Don't introduce a "lint cleanup" mini-sprint.
