# Plan: Workflow reassign & cancel

| Field | Value |
|-------|-------|
| Spec | ./workflow-006-reassign-cancel.md |
| Status | approved |

## Approach

Add `POST .../reassign` and `POST .../cancel` on instances. v1: admin/manager cancel; reassign changes current-stage actor (user/role override) with audit transition. Cancel sets instance `Cancelled`; if `linkedEntityType=ServiceRequest`, set request `status=Cancelled`. Unauthorized → 403.

## Files / areas touched

- `apps/api/src/workflows/` — reassign/cancel endpoints + audit rows
- Prisma instance status enum includes `Cancelled` if needed
- `packages/shared` — request bodies, API paths
- Sync hook into Module 9 ServiceRequest status
- Unit tests for cancel audit, reassign advance rights, 403

## Risks

- Cancel after Completed must be rejected
- ServiceRequest sync must not circular-import; use EventsModule or exported service

## Cross-module impact

- workflow-003 audit patterns; service-003 status

## Test plan

- Cancel → Cancelled + audit; linked request Cancelled
- Reassign changes who may advance
- Unauthorized cancel → 403
