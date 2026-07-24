# Feature: Comments on any entity

| Field | Value |
|-------|-------|
| Module | Collaboration |
| Owner | Abubeker Assefa |
| Status | approved |
| Spec ID | collab-001 |
| Priority | Must |

## Goal

Comment threads on Property, Client, Document, or WorkflowInstance via `linkedEntityType` / `linkedEntityId`.

## API

- `GET /api/v1/comments?entityType=&entityId=` — oldest-first thread
- `POST /api/v1/comments` `{ entityType, entityId, body }`

Permissions: `comments:read` / `comments:write`, plus view access to the target entity (`properties:read`, `clients:read`, `documents:read`, or `workflows:read`).

## Acceptance

1. Comments list only for the requested entity.
2. Empty body rejected with VALIDATION_ERROR.
3. Unknown entity → 404 / validation as appropriate.
