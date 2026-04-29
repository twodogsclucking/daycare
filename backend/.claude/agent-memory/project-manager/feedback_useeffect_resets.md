---
name: useEffect synchronous setState resets
description: Next.js 16 / React 19 ESLint flags synchronous setState calls at the top of a useEffect body
type: feedback
---

When writing a `useEffect` that fetches data, do NOT include `setLoading(true); setError(false);` synchronously at the top of the effect body. The `react-hooks/set-state-in-effect` rule will flag it.

**Why:** Sprint 27 dev hit this exact lint error in `children/[id]/page.tsx` and resolved it by removing the resets and trusting the initial `useState` defaults. For single-mount effects (`[id, token]` deps), the resets are redundant — the state already starts in the loading-true / error-false state. For re-fetch flows triggered by an action (e.g. a Retry button), put the resets in the action handler, not inside the effect body.

**How to apply:** When writing sprint plans that include `useEffect` data-fetching, do NOT include `setIsLoading(true)` / `setError(false)` snippets at the top of the effect. Either omit them (initial-mount fetch) or move them to a separately-invoked load function (retry-style fetch).
