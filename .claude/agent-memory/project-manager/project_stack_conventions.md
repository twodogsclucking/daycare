---
name: Backend stack conventions established through Sprint 10
description: Locked-in backend patterns the Developer has validated — do not change without explicit reason
type: project
---

Backend conventions validated through Sprint 10:

- Prisma v7 with `prisma.config.ts` + `@prisma/adapter-pg` driver (not the legacy client). Generated client lives at `backend/src/generated/prisma` — but controllers import `prisma` from `../lib/prisma`, never the generated path directly.
- Prisma v7 supports `@@index([col, col(sort: Desc)])` — no fallback needed.
- Express v5 — `req.params` values are typed `string | string[]`; accepted workaround is `req.params['id'] as string`.
- Auth: `authenticate` middleware populates `req.user` with `AuthPayload` where `role` is strongly typed to the Prisma `Role` enum.
- RBAC: `authorizeRoles(allowed: Role[])` factory in `backend/src/middleware/rbac.middleware.ts`. Applied per-route, not globally. Router-level `authenticate` + per-route `authorizeRoles([...])`.
- File layout: `controllers/<resource>.controller.ts` + `routes/<resource>.routes.ts`, mounted under `/api/<resource>` in `backend/src/index.ts`. Named async exports returning `Promise<void>`, signature `(req: AuthRequest, res: Response)`.
- Validation style: manual guard clauses + explicit `res.status().json({ error: '...' })` for domain errors (Sprint 10+), `{ message: '...' }` for auth/middleware errors. No Zod.
- Ownership helpers: DB-hitting checks live in `backend/src/lib/ownership.ts` (`userOwnsSchool`, `getClassWithSchool`, `userOwnsClassSchool`, `userTeachesClass`, `userTeachesStudent`). Pure visibility logic (no reuse yet) stays local to the controller (e.g. `isClassVisible` in `class.controller.ts`). Extract to `ownership.ts` on the second caller (YAGNI).
- `404`-over-`403` to prevent existence leaks when the resource is addressed by id from the body/path and the requester should not learn it exists. Route-layer `authorizeRoles` still returns `403` — that stays.
- First-user bootstrap: `register` assigns SUPER_ADMIN when `prisma.user.count() === 0`, else PARENT.
- Select hygiene: never `include: { author: true }` or any User relation bare — always `select: { id: true, email: true, role: true }` to exclude `passwordHash`. `SAFE_USER_SELECT` constant in `class.controller.ts` sets the pattern.
- Pagination: offset-based (`limit` default 50, max 100; `offset` default 0). Invalid values clamp silently to defaults — never 400 on pagination input.
- P2002 retry pattern (Sprint 9) is the default for any code-generation endpoint hitting a unique collision.
- `prisma.$transaction([updateA, updateB])` array form is the default for multi-write atomicity.
- Schema renames to watch: `User.logs → User.authoredLogs` (Sprint 10). DB relation name unchanged (`"LogAuthor"`), only the TS field moved.

**Why:** These were deliberately chosen and are working smoothly. Introducing alternatives (Zod, new ORM patterns, global middleware) mid-project would fragment the codebase.

**How to apply:** Sprint instructions should explicitly reuse these patterns and forbid introducing new validation libs / middleware layers without justification.
