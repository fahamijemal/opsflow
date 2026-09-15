# Feature: ServiceRequest comment thread

| Field | Value |
|-------|-------|
| Module | Service |
| Owner | TBD — coordinator assign |
| Status | approved |
| Spec ID | service-006 |
| Priority | Must |

## Goal

Provide an open message thread on a ServiceRequest visible to the client and staff for the life of the request. Distinct from workflow stage-advance comments (`commentRequired` on advance).

## Out of scope

- Private staff-only notes (deferred)
- Real-time WebSocket for RequestComment (Could; poll/refetch OK in v1)
- Polymorphic Module 6 Comment replacement

## Actors & permissions

| Actor | Can |
|-------|-----|
| Client (`service-requests:comment`) | List/post on own requests |
| Staff with request read/write | List/post on any accessible request |

## Data

`RequestComment`: serviceRequestId, authorUserId, body, createdAt.

### Migration notes

- Create `RequestComment` table; index `(serviceRequestId, createdAt)`

## API / UI contract

- `GET /api/v1/service-requests/:id/comments` — chronological or newest-first (newest-first)
- `POST /api/v1/service-requests/:id/comments` — body `{ "body": "..." }` non-empty
- On create → emit Module 6 notification (collab-005)

### UI

- Thread panel on `DS-REQUEST-DETAIL`

## Acceptance criteria

1. Client and staff see the same thread on a request.
2. Empty body → 400.
3. Client cannot comment on another client’s request.
4. Posting creates in-app notification for the other party per collab-005.

## Dependencies

- service-003, collab-005, access-012

## Open questions

- None.
