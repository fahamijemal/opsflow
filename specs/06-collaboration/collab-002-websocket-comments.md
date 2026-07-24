# Feature: WebSocket comment broadcast

| Field | Value |
|-------|-------|
| Module | Collaboration |
| Owner | Abubeker Assefa |
| Status | approved |
| Spec ID | collab-002 |
| Priority | Must |

## Goal

On `POST /comments`, emit `entity:comment:new` to Socket.IO room for that entity so open viewers receive the comment within 2s without polling.

## Protocol

- Namespace: `/realtime`
- Auth: JWT in `handshake.auth.token`
- Room: `entity:{LinkedEntityType}:{uuid}`
- Event: `entity:comment:new` payload = `CommentDto`
