---
name: Frontend scaffold already exists at Sprint 19 (2026-04-25)
description: Frontend Next.js scaffold predates Sprint 19 plan; auth flow done; Sprint 19 ships first real feature, not scaffolding
type: project
---

The frontend scaffold was built before Sprint 19 began. As of Sprint 19 planning, `frontend/` already contains:

- Next.js 16.2.4, React 19.2.4, Tailwind 4, shadcn (base-nova style), TypeScript
- `AuthProvider` with cookie-based JWT (`daycare_token`, 7-day, `js-cookie`), `useAuth` hook, `/auth/me` rehydration on mount
- `lib/api.ts` — fetch wrapper with `get/post/patch/delete`, throws `Error(data?.message ?? ...)` (this is a bug for domain `{error}` errors — Sprint 19 must fix it)
- `(auth)/login` and `(auth)/register` pages — full forms with `react-hook-form + zodResolver`, sonner toasts, redirects to `/dashboard`
- `dashboard/page.tsx` — placeholder stat cards, role-keyed labels, sign-out
- Marketing landing at `/` with hero/features/roles
- ui components installed: button, card, input, label, sonner

**Why this matters for sprint planning:**
- Sprint 19 is NOT "frontend sprint 1: scaffolding". The scaffold is done. Sprint 19 is the FIRST REAL FEATURE.
- Frontend uses **`react-hook-form + zod` for forms**. This is the frontend convention. Backend manual-guards convention is unaffected.
- Frontend has its own CLAUDE.md/AGENTS.md saying "this is NOT the Next.js you know" — dev must read `node_modules/next/dist/docs/` before writing routing/server-component code.

**How to apply:**
- Pick the smallest feature slice that exercises real auth + RBAC + error display end-to-end. SUPER_ADMIN Schools (list + create + detail) is the natural choice because the auth controller bootstraps the first user as SUPER_ADMIN, so it's testable from a fresh DB without seeding.
- Fix the `api.ts` error-message extraction to handle both `{ error }` (domain) and `{ message }` (auth/middleware) shapes — the backend convention is split and the frontend cannot show useful errors otherwise.
- Build a role-aware dashboard shell: redirect non-SUPER_ADMIN users away from /schools, show role-appropriate nav.
- Do NOT try to build all role workflows in one sprint. SUPER_ADMIN slice first; SCHOOL_ADMIN, TEACHER, PARENT slices come in subsequent sprints.
