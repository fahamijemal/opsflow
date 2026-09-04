# Feature: WebSocket comment broadcast

| Field | Value |
|-------|-------|
| Module | Collaboration |
| Owner | Abubeker Assefa |
| Status | implemented |
| Spec ID | collab-002 |
| Priority | Must |

## Goal

On `POST /comments`, emit `entity:comment:new` to Socket.IO room for that entity so open viewers receive the comment within 2s without polling.

## Protocol

- Namespace: `/realtime`
- Auth: JWT in `handshake.auth.token`
- Room: `entity:{LinkedEntityType}:{uuid}`
- Event: `entity:comment:new` payload = `CommentDto`

## UI

- Detail pages that host comments (property, client, document, workflow) join room `entity:{type}:{id}` on mount; leave on unmount
- On `entity:comment:new`, append to local thread if `id` not already present (dedupe with own POST response)
- No separate screen; behavior visible on `DS-*-DETAIL` comment panels
- Failure to connect: fall back to REST list; do not block page render
