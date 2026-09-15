# Plan: Staff service request queue

| Field | Value |
|-------|-------|
| Spec | ./service-007-staff-request-queue.md |
| Status | approved |

## Approach

Staff `/service-requests` queue (`DS-REQUEST-QUEUE`) over `GET /service-requests` with filters `assignedTo=me`, `status`, `slaState`. Default sort: breached → dueSoon → `updatedAt` desc. Clients using staff-only query params (`assignedTo`) → **403**. slaState from workflow-009 computation.

## Files / areas touched

- `apps/api/src/service-requests/` — filter + sort + client 403 on staff params
- `apps/web` — `/service-requests` queue table + filters
- Shared query DTO types
- Unit tests for me-filter, sla filter, client 403

## Risks

- Filtering by computed slaState may need in-memory/SQL helper — keep consistent with workflow-009
- Avoid privilege escalation if client omits role checks

## Cross-module impact

- service-003, workflow-009

## Test plan

- `assignedTo=me` only caller’s rows
- `slaState=breached` only breached
- Client + `assignedTo` → 403
