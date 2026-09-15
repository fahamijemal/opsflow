# Feature: Staff service request queue

| Field | Value |
|-------|-------|
| Module | Service |
| Owner | TBD — coordinator assign |
| Status | approved |
| Spec ID | service-007 |
| Priority | Must |

## Goal

Staff-facing workload view of ServiceRequests filtered by assignee, status, and derived slaState.

## Out of scope

- Auto-assignment / load balancing
- Client access to this view

## Actors & permissions

| Actor | Can |
|-------|-----|
| Admin / Manager / Staff with `service-requests:read` | Use queue |
| Client | 403 |

## API / UI contract

- `GET /api/v1/service-requests?assignedTo=me&status=&slaState=`
  - `assignedTo=me` → `assignedStaffUserId === currentUser.id`
  - `slaState` = `onTrack` \| `dueSoon` \| `breached` (computed; filter in app or SQL helper)
- Sort: breached first, then dueSoon, then updatedAt desc (recommended default)
- **Design:** `DS-REQUEST-QUEUE`
- Route: `/service-requests` (staff)

## Acceptance criteria

1. `assignedTo=me` returns only rows assigned to the caller.
2. `slaState=breached` returns only breached requests (per workflow-009).
3. Client calling with staff filters still only sees own requests (no privilege escalation) or 403 on staff-only query params — prefer **403** for `assignedTo` when role=client.

## Dependencies

- service-003, workflow-009

## Open questions

- None.
