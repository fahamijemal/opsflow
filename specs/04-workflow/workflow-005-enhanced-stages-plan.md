# Plan: Enhanced workflow stages

| Field | Value |
|-------|-------|
| Spec | ./workflow-005-enhanced-stages.md |
| Status | approved |

## Approach

Extend template stage JSON with `dueInDays`, `commentRequired`, `assigneeType` (`role`|`user`|`client`), reserved `escalateToRole`. Persist `stageEnteredAt` on instance for SLA. Advance: missing comment when required → `400 COMMENT_REQUIRED`. Client assignee advances only when portal user’s `clientId` matches linked ServiceRequest/Client.

## Files / areas touched

- `apps/api` — template Zod/validation; advance path; `stageEnteredAt`
- `packages/shared` — stage definition types
- Prisma instance field if not present + migration
- Template editor UI deferred to workflow-008 but API must accept fields
- Unit tests for persist, COMMENT_REQUIRED, client assignee

## Risks

- Resolving client assignee needs ServiceRequest/Client link (workflow-007)
- Existing templates without new fields must remain valid (defaults)

## Cross-module impact

- access-012 portal actors; workflow-007 binding; workflow-009 SLA math

## Test plan

- Template with dueInDays/commentRequired round-trips on GET
- Advance without comment when required → 400
- assigneeType=client only advanceable by matching portal client
