# Feature: Self-service profile (`PATCH /users/me`)

| Field | Value |
|-------|-------|
| Module | Access |
| Owner | Kalid Abdulkerim Behre |
| Status | implemented |
| Spec ID | access-004 |
| Priority | Must (SRS v1.0 §4.8) |

## Goal

Any authenticated active user can update their own contact details (name, phone, department) via `PATCH /users/me` without needing `users:write`. They cannot change their own role or status.

## Out of scope

- Password change / reset
- Changing email
- Role or status self-service
- Login activity — access-005
- Permission matrix UI — access-006
- NextAuth.js frontend swap

## Actors & permissions

| Actor | Can |
|-------|-----|
| Any authenticated active user (any role, including unassigned) | `PATCH /users/me` for own contact fields; `GET /auth/me` already exists |
| Caller | Cannot set `roleCode`, `status`, `email`, `password`, or `isPlatformAdmin` on this endpoint |

No extra permission code — identity is “self”.

## Data

No schema changes. Reuses `User.displayName`, `phone`, `department`.

## API / UI contract

Base path `/api/v1`. Auth required.

### `PATCH /api/v1/users/me`

- Body: optional `displayName` / `name`, `phone`, `department` (same rules as admin `PATCH /users/:id` profile fields)
- At least one field required
- Empty `name` / `displayName` → `400 VALIDATION_ERROR`
- Success `200 { "data": AuthUserDto }`
- Audit: `user.updated` with `changedFields` (actor = self)

Route registration: declare `@Patch('me')` **before** `@Patch(':id')` so Nest does not treat `me` as a UUID.

### UI

- Simple `/profile` page (or section): edit name, phone, department; save calls `PATCH /users/me`
- Link from home when authenticated
- Invalidate `['auth', 'me']` on success

### Shared types

`UpdateMeRequest`. `API_PATHS.usersMe` (already reserved in shared if present).

## Acceptance criteria

1. Authenticated Staff (or Admin) can `PATCH /users/me` with `displayName` / `phone` / `department` and receive updated AuthUserDto.
2. Omitting all fields → `400 VALIDATION_ERROR`.
3. Body fields `roleCode` / `status` are ignored or rejected; stored role and status unchanged.
4. Unauthenticated → `401`.
5. Inactive user cannot call the endpoint (`401 USER_INACTIVE` via JwtStrategy).
6. Web profile form updates contact details without Admin `users:write`.

## Dependencies

- access-001, access-003
- [specs/08-access/README.md](./README.md)

## Open questions

- None.
