---
name: Daycare.mn project overview
description: Core facts about the Daycare.mn SaaS project — domain, stack decisions, and PM handover model
type: project
---

Daycare.mn is a SaaS platform for kindergartens in Mongolia. Roles: SUPER_ADMIN, SCHOOL_ADMIN, TEACHER, PARENT. Features span newsfeed, private logs, CCTV (RTSP via MediaMTX), chat (Socket.io), and QPay billing.

**Why:** The project has a multi-tenant structure where School is the tenant root; Class belongs to School; Student belongs to Class. Every resource endpoint must enforce tenant-scoped RBAC, not just role-based RBAC.

**How to apply:** When planning sprints, expect new resources to need four-way visibility rules (SUPER_ADMIN sees all, SCHOOL_ADMIN sees their tenant, TEACHER sees their assignments, PARENT sees their own child's scope). Bake this into every CRUD sprint plan. Prefer 404 over 403 when existence-leak matters.
