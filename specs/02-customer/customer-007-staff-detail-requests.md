# Feature: Staff client detail — service requests & workflows

| Field | Value |
|-------|-------|
| Module | Customer |
| Owner | Hamid Abdureshid |
| Status | approved |
| Spec ID | customer-007 |
| Priority | Must |

## Goal

Extend staff Client detail to list the client’s ServiceRequests and linked workflows, replacing the previous “workflow links out of scope” gap in customer-004.

## Out of scope

- Implementing ServiceRequest APIs (Module 9)
- Portal My Services UI (service-005)

## Actors & permissions

| Actor | Can |
|-------|-----|
| Admin / Manager / Staff with `clients:read` | View sections |
| Admin / Manager with service-request write | Start/assign from detail if Module 9 exposes actions |

## Data / API

- Client detail page calls `GET /service-requests?clientId=:id` (staff)
- Each row links to `/service-requests/:id` and workflow when `workflowInstanceId` set
- Amend customer-004: **workflow links are in scope** via ServiceRequests (not a separate subscription model)

## UI

- `DS-CLIENT-DETAIL` new section: **Service Requests** (title, service name, status, progress %, slaState, link)
- Optional “View workflow” when instance exists

## Acceptance criteria

1. Client with ServiceRequests shows them on staff detail newest-first.
2. Empty state copy when none exist.
3. customer-004 out-of-scope bullet for “Workflow links” is superseded by this spec.

## Dependencies

- customer-004, service-003, service-004, workflow-007

## Open questions

- None.
