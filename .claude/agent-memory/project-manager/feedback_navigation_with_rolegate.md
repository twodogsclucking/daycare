---
name: Add navigation when widening RoleGate
description: Any sprint that opens RoleGate to a new role must also add at least one nav path for that role, in the same sprint
type: feedback
---

When a sprint widens `RoleGate allow={[...]}` on a page to include a new role, that same sprint must add at least one navigation path to that route for the new role — either a dashboard `ROLE_NAV` entry, a button on a list page that role can already reach, or a link on a related detail page.

**Why:** Sprint 28 widened `/classes/[id]` to include TEACHER but added no path from anywhere TEACHER could see it. Resulted in dead-route bug discovered post-sprint requiring dedicated Sprint 29 to fix. Wasteful.

**How to apply:** During PM planning, whenever a task list includes "widen RoleGate" or "open access to role X", grep for nav paths to that route. If none exist for role X, add at least one nav task to the same sprint's plan. Treat "gate opened but route unreachable" as a sprint-blocking gap, not a follow-up.
