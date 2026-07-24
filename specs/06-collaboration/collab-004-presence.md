# Feature: Presence indicator

| Field | Value |
|-------|-------|
| Module | Collaboration |
| Owner | Abubeker Assefa |
| Status | approved |
| Spec ID | collab-004 |
| Priority | Should |

## Goal

Show who else is viewing the same entity. Events `presence:join` / `presence:leave`; update within 5s of navigate-away (disconnect or leave).

## Protocol

- Client → `presence:join` `{ entityType, entityId }`
- Client → `presence:leave` `{ entityType, entityId }`
- Server → same events with `{ userId, displayName, entityType, entityId }`
- Server → `presence:sync` to joiner with `{ viewers: [...] }`
