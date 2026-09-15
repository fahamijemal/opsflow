# Plan: ServiceRequest comment thread

| Field | Value |
|-------|-------|
| Spec | ./service-006-request-comments.md |
| Status | approved |

## Approach

Add `RequestComment` table and `GET/POST /service-requests/:id/comments` (newest-first). Enforce ownership for clients; staff with request access can post. Distinct from workflow advance comments. On create, emit Module 6 notification (collab-005). v1: poll/refetch on detail — no WebSocket.

## Files / areas touched

- `apps/api/prisma/schema.prisma` + migration + index `(serviceRequestId, createdAt)`
- `apps/api/src/service-requests/comments*` or nested controller
- `packages/shared` — comment DTO, paths, matrix `service-requests:comment` if needed
- `apps/web` — thread panel on `DS-REQUEST-DETAIL`
- Unit tests + notify hook assertion

## Risks

- Do not reuse polymorphic Module 6 Comment as replacement
- Notification recipient rules must match collab-005 (assigned vs managers)

## Cross-module impact

- collab-005 triggers; access-012; service-003 ownership

## Test plan

- Same thread for client and staff
- Empty body → 400
- Cross-client comment → 403/404
- Post creates in-app notification per collab-005
