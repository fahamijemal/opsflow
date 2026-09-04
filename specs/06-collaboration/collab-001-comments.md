# Feature: Comments on any entity

| Field | Value |
|-------|-------|
| Module | Collaboration |
| Owner | Abubeker Assefa |
| Status | implemented |
| Spec ID | collab-001 |
| Priority | Must |

## Goal

Comment threads on Property, Client, Document, or WorkflowInstance via `linkedEntityType` / `linkedEntityId`.

## API

- `GET /api/v1/comments?entityType=&entityId=` — oldest-first thread
- `POST /api/v1/comments` `{ entityType, entityId, body }`

Permissions: `comments:read` / `comments:write`, plus view access to the target entity (`properties:read`, `clients:read`, `documents:read`, or `workflows:read`).

## UI

- Embedded on entity detail screens (no standalone route):
  - Property notes — [DS-PROP-DETAIL](../00-product/design-system.md#ds-prop-detail)
  - Client notes — [DS-CLIENT-DETAIL](../00-product/design-system.md#ds-client-detail)
  - Document comments — [DS-DOC-DETAIL](../00-product/design-system.md#ds-doc-detail)
  - Workflow comments (right column) — [DS-WF-DETAIL](../00-product/design-system.md#ds-wf-detail)
- Component: `CommentBox` + thread list (`ActivityFeed`-style for notes where applicable)
- Labels: “Add a note…” / “Post Note” on property & client; “Add a comment…” / “Post” on document & workflow
- Thread oldest-first; show author avatar, display name, relative time, body
- Hide compose when user lacks `comments:write`; still show thread if `comments:read`
- Shared component in design-system §3: `CommentBox`

## Acceptance

1. Comments list only for the requested entity.
2. Empty body rejected with VALIDATION_ERROR.
3. Unknown entity → 404 / validation as appropriate.
4. Posting from any of the four detail screens appends to that entity’s thread without full page reload.
