# Feature: Activate / deactivate user

| Field | Value |
|-------|-------|
| Module | Access |
| Owner | Kalid Abdulkerim Behre |
| Status | implemented |
| Spec ID | access-003 |
| Priority | Must (SRS v1.0 §4.8) |

## Goal

Admins can activate or deactivate a user. A deactivated user’s next authenticated request is rejected immediately — no re-login required to revoke access.

## Out of scope

- `PATCH /users/me` self-service — access-004
- Login activity log — access-005
- Password reset / invite flows
- Soft-delete or hard-delete of users
- NextAuth.js frontend swap
- Dashboard shell move under `(dashboard)/admin/`

## Actors & permissions

| Actor | Can |
|-------|-----|
| Admin (`users:write`) | `PATCH /users/:id/status` to `active` or `inactive` |
| Manager / Staff | Cannot change status (403 `FORBIDDEN_ROLE`) |
| Any authenticated user | Next request after deactivation → `401 USER_INACTIVE` |
| Deactivated user | Login fails with `401 USER_INACTIVE` |

Admin cannot deactivate **themselves** (avoids lockout) → `400 VALIDATION_ERROR`.

## Data

### `User` (addition)

| Field | Type | Notes |
|-------|------|-------|
| status | text | `active` \| `inactive`; default `active` |

Existing users backfilled to `active`.

### Migration notes

- Add `status` NOT NULL DEFAULT `'active'`
- Index optional on `status` for filters (not required this feature)
- Seeded admin remains `active`

## API / UI contract

Base path `/api/v1`. Auth required. Envelope per [api-conventions.md](../00-product/api-conventions.md).

### Immediate revoke (authn)

On every authenticated request (after JWT signature/expiry checks), load the user from the DB by `sub`:

- Missing user → `401 UNAUTHORIZED`
- `status === 'inactive'` → `401` `{ "error": { "code": "USER_INACTIVE", "message": "…" } }`
- Otherwise attach `RequestUser` from **DB** (`role`, `isPlatformAdmin`, email) — not stale JWT claims — so role/status changes apply on the next request

`POST /auth/login` also rejects inactive users with the same `USER_INACTIVE` code (do not issue a token).

### `PATCH /api/v1/users/:id/status`

- Requires `users:write`
- Body: `{ "status": "active" \| "inactive" }`
- Unknown id → `404 USER_NOT_FOUND`
- `id === caller` → `400 VALIDATION_ERROR`
- Invalid status → `400 VALIDATION_ERROR`
- Success `200 { "data": AuthUserDto }` including `status`
- Audit: `user.updated` with `changedFields: ["status"]`

### AuthUserDto

Add:

```json
"status": "active"
```

List/create/get/role responses include `status`. New users are always created `active`.

### UI

- `/users` list shows Active / Inactive
- Admin: Activate / Deactivate control per row (disabled for self)
- Invalidate `['users']` after success

### Shared types

`UserStatus = 'active' | 'inactive'`. `UpdateUserStatusRequest`. `API_PATHS.userStatus(id)`.

## Acceptance criteria

1. Migration adds `User.status` defaulting to `active`; existing rows are active.
2. Admin can deactivate another user; that user’s next `GET /auth/me` (or any protected route) returns `401 USER_INACTIVE` without re-login.
3. Deactivated user cannot log in (`401 USER_INACTIVE`).
4. Admin can reactivate; subsequent login and protected routes succeed.
5. Staff/Manager calling `PATCH .../status` gets `403 FORBIDDEN_ROLE` with `requiredRole: "admin"`.
6. Admin cannot deactivate themselves (`400 VALIDATION_ERROR`).
7. Web `/users` shows status and lets Admin toggle it.
8. JWT role/status for authz on protected routes come from the DB load in the JWT strategy (stale JWT role no longer grants access after a DB role change either).

## Dependencies

- access-001, access-002
- [specs/08-access/README.md](./README.md)

## Open questions

- None.
