# Feature: ServiceRequest CRUD + auto workflow start

| Field | Value |
|-------|-------|
| Module | Service |
| Owner | TBD — coordinator assign |
| Status | approved |
| Spec ID | service-003 |
| Priority | Must |

## Goal

Clients (and staff on behalf of a client) create ServiceRequests. On create, if the Service has `defaultWorkflowTemplateId`, auto-start a WorkflowInstance linked to the ServiceRequest and set `workflowInstanceId`; status moves toward delivery (`Submitted` → `InDelivery` when workflow starts, else `Submitted` / `InReview`).

## Out of scope

- Request detail UI — service-004
- Comments — service-006
- Estimate financial fields

## Actors & permissions

| Actor | Can |
|-------|-----|
| Client (`service-requests:write`) | Create for own `clientId` only |
| Admin / Manager | Create for any clientId; list all |
| Staff | List/read; patch assigned fields per policy |

## Data

See `ServiceRequest` in [data-model.md](../00-product/data-model.md).

Create body: `serviceId`, `title`, `description`, optional `budgetNote`, `expectedTimelineNote`, optional `clientId` (staff only; clients ignore and use session).

### Auto-start rules

1. Validate Service is Published (for client create).
2. Insert ServiceRequest `status=Submitted`.
3. If `defaultWorkflowTemplateId` set → create WorkflowInstance with `linkedEntityType=ServiceRequest`, `linkedEntityId=request.id`; set `workflowInstanceId`; set `status=InDelivery`.
4. If no template → leave `Submitted` for staff to start later (workflow-007).
5. Emit notification trigger event for assignees (collab-005).

### Migration notes

- Create `ServiceRequest` table + indexes

## API / UI contract

- `POST /api/v1/service-requests`
- `GET /api/v1/service-requests` — client: own only; staff: filters in service-007
- `GET /api/v1/service-requests/:id` — ownership check
- `PATCH /api/v1/service-requests/:id` — status, assignedStaffUserId (staff); limited client edits while `Submitted` only (title/description)

## Acceptance criteria

1. Client create with Published service + default template → 201 with non-null `workflowInstanceId` and status `InDelivery`.
2. Client cannot create for another clientId.
3. Staff can create on behalf of a client.
4. Cancelled/Completed transitions follow staff rules (detail in service-004).

## Dependencies

- service-001, workflow-007, access-012, Module 2 Client

## Open questions

- None.
