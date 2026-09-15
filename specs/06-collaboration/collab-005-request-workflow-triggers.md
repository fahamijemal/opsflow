# Feature: Request & workflow notification triggers

| Field | Value |
|-------|-------|
| Module | Collaboration |
| Owner | Abubeker Assefa |
| Status | approved |
| Spec ID | collab-005 |
| Priority | Must |

## Goal

Extend in-app notifications (collab-003) for ServiceRequest / portal delivery: stage changes, RequestComments, and SLA dueSoon/breached. Channel v1 is **in-app only**; email deferred.

## Out of scope

- Email / SMS channels
- Digest / batching
- WebSocket push for notifications (bell refetch / existing patterns OK)

## Actors & permissions

| Actor | Can |
|-------|-----|
| Any authenticated with `notifications:read` | List own notifications |
| System | Create notification rows |

## Triggers & recipients

| Trigger | Recipients |
|---------|------------|
| Workflow stage change on ServiceRequest-linked instance | Client (own request); newly assigned stage actor(s) |
| New RequestComment from staff | Client of that request |
| New RequestComment from client | `assignedStaffUserId` if set; else managers with service-requests read (or last staff commenter) — **v1: assignedStaffUserId + all admin/manager optional clutter — prefer assigned only; if null notify managers** |
| SLA → dueSoon or breached | assigned staff; managers (optional); not the client unless stage is client-owned — **v1: assigned staff + client if assigneeType client else staff/manager only** |

## Data

Extend `Notification.type` values:

- `workflow_stage_change` (or keep `workflow_stage_assignment`)
- `service_request_comment`
- `sla_due_soon`
- `sla_breached`

`linkedEntityType` / `linkedEntityId` → ServiceRequest or WorkflowInstance for deep-link.

## API / UI contract

- Existing `GET /notifications`, mark read
- Deep-link: portal `/portal/service-requests/:id` for clients; staff `/service-requests/:id`
- One notification row per event

## Acceptance criteria

1. Stage advance creates in-app notification for the next assignee.
2. Staff comment on request notifies the client.
3. Client comment notifies assigned staff when assigned.
4. No email is sent by this feature.

## Dependencies

- collab-003, service-006, workflow-003, workflow-009, access-012

## Open questions

- None.
