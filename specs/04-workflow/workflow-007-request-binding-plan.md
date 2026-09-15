# Plan: ServiceRequest workflow binding

| Field | Value |
|-------|-------|
| Spec | ./workflow-007-request-binding.md |
| Status | approved |

## Approach

Extend shared `linkedEntityType` with `ServiceRequest` (optional `Service`). Allow instance create linked to a request; expose `progressPercent = floor((currentStageIndex / totalStages) * 100)` (complete → 100). Client may advance only when current stage `assigneeType=client` for own request. Staff may start workflow when auto-start skipped.

## Files / areas touched

- `packages/types` / `packages/shared` — polymorphic union
- `apps/api/src/workflows/` — create validation, progress on GET
- Hook used by service-003 auto-start
- Unit tests for progress, client advance 403 on staff stage

## Risks

- Dual ownership with Module 9 — Workflow owns instance; ServiceRequest stores `workflowInstanceId`
- Template `allowClientStart` reserved — do not enable arbitrary client instance create

## Cross-module impact

- service-003/004; workflow-005 client assignee; architecture polymorphic convention

## Test plan

- Instance linked to ServiceRequest visible on request detail
- Progress updates on advance
- Client cannot advance manager-assigned stage → 403
