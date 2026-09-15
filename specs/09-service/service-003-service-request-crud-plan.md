# Plan: ServiceRequest CRUD + auto workflow start

| Field | Value |
|-------|-------|
| Spec | ./service-003-service-request-crud.md |
| Status | approved |

## Approach

Add Prisma `ServiceRequest` + Nest module. Client create uses session `clientId`; staff may pass `clientId`. On create: validate Published for clients; insert `Submitted`; if Service has `defaultWorkflowTemplateId`, start WorkflowInstance (`linkedEntityType=ServiceRequest`), set `workflowInstanceId`, status `InDelivery`. Emit assignee notify hook for collab-005. List/get enforce ownership; limited client PATCH while `Submitted`.

## Files / areas touched

- `apps/api/prisma/schema.prisma` + migration + indexes
- `packages/config/permission-matrix.json` — `service-requests:*`
- `packages/shared` — DTOs, API paths, `linkedEntityType` union
- `apps/api/src/service-requests/` + workflow start integration
- Unit tests for auto-start, ownership, staff-on-behalf

## Risks

- Transactional create + workflow start — avoid orphan instance on failure
- Circular dep with workflow-007 — share start helper via WorkflowsModule export

## Cross-module impact

- Module 4 instance create; Module 2 Client; access-012; collab-005 event

## Test plan

- Client + Published + default template → 201, `workflowInstanceId`, `InDelivery`
- Client cannot create for another clientId
- Staff create on behalf works
- No template → `Submitted`, null workflow
