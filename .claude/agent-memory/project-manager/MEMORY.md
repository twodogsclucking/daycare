# Memory Index

## Project facts (slow-changing)
- [Daycare.mn project overview](project_daycare_mn.md) — multi-tenant kindergarten SaaS; every sprint needs 4-way tenant-scoped RBAC
- [Backend stack conventions](project_stack_conventions.md) — Prisma v7, Express v5, RBAC pattern, validation style
- [Unified Project State file](reference_project_state_file.md) — single source of truth, 3-section structure
- [Sprint numbering anomaly](project_sprint_numbering_anomaly.md) — verify Section 3 matches Section 2 plan before overwriting; cross-check filesystem
- [Frontend pivot decision](project_frontend_pivot_decision.md) — backend hardening + file upload first, then frontend; QPay real client deferred

## Reusable feedback rules (apply to future sprints)
- [Credential-blocked integration pattern](feedback_credential_blocked_sprints.md) — when ops/creds block go-live, do hardening + audit + first test file
- [Pure-test-coverage sprint shape](feedback_test_coverage_sprints.md) — when shipped endpoints lack tests; forbid controller edits
- [Stub-first external integrations](feedback_stub_first_external_integrations.md) — interface/types/services/factory shape for any credential-blocked integration
- [Verify endpoint state before planning](feedback_verify_endpoint_state_before_planning.md) — grep routes/controllers before scoping a sprint as "add X"
- [Verification gate after env-blocked sprint](feedback_verification_gate_after_env_block.md) — start next sprint with a hard test-run gate
- [Add nav when widening RoleGate](feedback_navigation_with_rolegate.md) — opening RoleGate to a new role REQUIRES same-sprint nav path
- [Prisma Decimal trailing-zero quirk](feedback_decimal_serialization_lock.md) — `500.00` serializes as `"500"`; never trailing zeros in assertions
- [Route count arithmetic](feedback_route_count_arithmetic.md) — say "+N new routes"; gate widenings on existing pages don't create routes
- [Stub storage URLs unreachable](feedback_stub_storage_unreachable_host.md) — `https://stub-storage.local` is not a real host; frontend uploaders must short-circuit the PUT in stub mode
- [Defer lint-warning fixes](feedback_lint_warning_deferral.md) — when a sprint intentionally accepts a lint warning to avoid premature config changes, batch the fix into the future sprint that removes the constraint

Sprint-specific snapshots (Sprints 18–36) live in `sprint-history.md`, not here.
