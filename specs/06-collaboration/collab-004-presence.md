# Feature: Presence indicator

| Field | Value |
|-------|-------|
| Module | Collaboration |
| Owner | Abubeker Assefa |
| Status | implemented |
| Spec ID | collab-004 |
| Priority | Should |

## Goal

Show who else is viewing the same entity. Events `presence:join` / `presence:leave`; update within 5s of navigate-away (disconnect or leave).

## Protocol

- Client → `presence:join` `{ entityType, entityId }`
- Client → `presence:leave` `{ entityType, entityId }`
- Server → same events with `{ userId, displayName, entityType, entityId }`
- Server → `presence:sync` to joiner with `{ viewers: [...] }`

## UI

- Show compact “Also viewing” strip on detail pages (`DS-PROP-DETAIL`, `DS-CLIENT-DETAIL`, `DS-DOC-DETAIL`, `DS-WF-DETAIL`): avatar initials for other viewers (exclude self)
- Join on mount / leave on unmount (or route change) for that entity
- Empty: hide strip (do not show “0 viewers”)
- Update within 5s of another user leaving
- No dedicated Figma frame; use `AvatarInitials` from design-system §3
