# Feature: In-app notifications

| Field | Value |
|-------|-------|
| Module | Collaboration |
| Owner | Abubeker Assefa |
| Status | implemented |
| Spec ID | collab-003 |
| Priority | Must |

## Goal

Per-user notification inbox for workflow stage assignments (and later mentions). REST create is internal; users list/mark-read own rows only.

## Data

`Notification`: id, userId, type, message, isRead, linkedEntityType?, linkedEntityId?, createdAt

Types v1: `workflow_stage_assignment`

## API

- `GET /api/v1/notifications` — current user
- `PATCH /api/v1/notifications/:id/read` — mark read

Permission: `notifications:read` (all roles). Create via exported service only.

## Out of scope (this slice)

- WebSocket push (collab-002)
- Mentions
