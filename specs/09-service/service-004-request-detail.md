# Feature: ServiceRequest detail

| Field | Value |
|-------|-------|
| Module | Service |
| Owner | TBD — coordinator assign |
| Status | approved |
| Spec ID | service-004 |
| Priority | Must |

## Goal

Request detail shows profile of the engagement: service name, status, documents, workflow stepper/progress, slaState, assignees, and entry points for comments.

## Out of scope

- Implementing SLA computation internals beyond consuming workflow-009
- Comment API — service-006

## Actors & permissions

| Actor | Can |
|-------|-----|
| Client | Own requests only |
| Staff | Any request with `service-requests:read` |

## API / UI contract

- `GET /service-requests/:id` returns DTO including:
  - core fields, service summary, client summary (staff)
  - `progressPercent` from workflow stage index
  - `currentStage`, `nextStage`, `slaState`
  - `workflowInstanceId`
- Documents: `GET /documents?linkedEntityType=ServiceRequest&linkedEntityId=:id`
- Staff may `PATCH` status to `Cancelled` / `Completed` when allowed; completing should require workflow completed or force-complete with audit (document in plan: prefer workflow reaches final stage then sync status `Completed`)

### UI

- Staff `/service-requests/[id]` and portal `/portal/service-requests/[id]`
- **Design:** `DS-REQUEST-DETAIL`

## Acceptance criteria

1. Detail shows progress % and current/next stage when workflow linked.
2. slaState displayed per workflow-009.
3. Client cannot open another client’s request (403/404).

## Dependencies

- service-003, workflow-007, workflow-008, workflow-009, document polymorphic update

## Open questions

- None.
