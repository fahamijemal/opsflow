# Feature: Invite user & account activation

| Field | Value |
|-------|-------|
| Module | Access |
| Owner | Kalid Abdulkerim Behre |
| Status | implemented |
| Spec ID | access-008 |
| Priority | Should (closes ui-001 `DS-AUTH-ACTIVATE` API gap) |

## Goal

Admins invite a new user with name, email, and role. The invitee opens `/activate?token=…`, sets a password (≥8 chars), and receives a JWT session redirected to `/dashboard` — completing `DS-AUTH-ACTIVATE`.

## Out of scope

- Email delivery of invite links (admin copies the activation URL from the API/UI)
- Forgot-password email flow
- NextAuth.js frontend swap
- Changing `POST /users` create-with-password (access-001 remains for immediate active accounts)

## Actors & permissions

| Actor | Can |
|-------|-----|
| Admin (`users:write`) | `POST /users/invite`; `POST /users/:id/resend-invite` for `invited` users |
| Unauthenticated | `GET /auth/activate?token=…`; `POST /auth/activate` |
| Invited user | Cannot log in until activation succeeds |
| Manager / Staff | Cannot invite (403 `FORBIDDEN_ROLE`) |

## Data

### `User.status` (extend)

| Value | Notes |
|-------|-------|
| `active` | Existing; can log in |
| `inactive` | Existing; cannot log in; access-003 |
| `invited` | New; created by invite; cannot log in until `POST /auth/activate` |

### `UserInvite` (new)

| Field | Type | Notes |
|-------|------|-------|
| id | UUID PK | |
| userId | UUID FK → User | one open invite per user (replace on resend) |
| tokenHash | text | argon2 hash of raw token; never store raw token |
| expiresAt | timestamptz | default now + 7 days |
| usedAt | timestamptz NULL | set on successful activation |
| createdByUserId | UUID FK → User | inviting admin |
| createdAt | timestamptz | |

### Migration notes

- Add `UserInvite` table + indexes on `userId`, `expiresAt`
- Extend shared `USER_STATUSES` with `invited`
- No backfill required

## API / UI contract

Base path `/api/v1`. Envelope per [api-conventions.md](../00-product/api-conventions.md).

### `POST /api/v1/users/invite`

- Requires `users:write`
- Body: `email`, `displayName` (or `name`), `roleCode` (required: `admin` \| `manager` \| `staff`), optional `phone`, `department`
- Creates `User` with `status: "invited"`, assigned role, random unusable `passwordHash`
- Creates `UserInvite` with hashed token, 7-day expiry
- Response `201 { "data": { "user": AuthUserDto, "activationUrl": string, "expiresAt": string } }`
  - `activationUrl` is absolute or path `/activate?token=<rawToken>` using `WEB_ORIGIN` env when set, else relative path
  - Raw token appears **only** in this response (and resend); never in DTOs or audit metadata
- Errors: `400 VALIDATION_ERROR`, `409 EMAIL_TAKEN`, `403 FORBIDDEN_ROLE`
- Audit: `user.invited` with `resourceId` = user id (no token)

### `POST /api/v1/users/:id/resend-invite`

- Requires `users:write`
- User must exist and `status === "invited"`; else `400 VALIDATION_ERROR`
- Invalidates prior unused invites for that user; creates a new token
- Response `200` same shape as invite (without requiring a new user)
- Audit: `user.invite_resent`

### `GET /api/v1/auth/activate?token=`

- Public
- Looks up unused, non-expired invite by verifying token against hashes for open invites (or store a token lookup key — implementation may use SHA-256 of raw token as unique `tokenLookup` plus argon2 `tokenHash`)
- Success `200 { "data": { "name", "email", "roleCode", "expiresAt" } }`
- Invalid / used / expired → `400` or `404` with `INVITE_INVALID`

### `POST /api/v1/auth/activate`

- Public
- Body: `{ "token": string, "password": string }`
- Password ≥ 8 characters; else `400 VALIDATION_ERROR`
- On success: set `passwordHash`, `status: "active"`, mark invite `usedAt`, issue same payload as login (`LoginResponseData`)
- Audit: `user.activated` + `auth.login`
- Errors: `INVITE_INVALID`, `VALIDATION_ERROR`

### Status interactions (access-003)

- `PATCH /users/:id/status` still only accepts `active` \| `inactive`
- Cannot transition `invited` → `active` via status patch (`400 VALIDATION_ERROR`); must use activate or admin password set via access-007 then status
- Invited users rejected by login and JWT guard with `401 USER_INACTIVE` (same code as inactive — message may say account not activated)

### UI

- **Design:** [design-system.md `DS-AUTH-ACTIVATE`](../00-product/design-system.md#ds-auth-activate), `DS-USER-LIST`
- `/activate`: load invite preview via `GET /auth/activate`; show read-only name/email/role; password + confirm; submit → store JWT → `/dashboard`
- `/users`: “Invite user” form (name, email, role required; no password); on success show copyable activation URL; Status column shows Invited; resend action for invited rows
- Keep existing “Add user” (create with password) as secondary/advanced option or tab

### Shared types

- `USER_STATUSES` includes `invited`
- `InviteUserRequest`, `InviteUserResponse`, `ActivatePreviewDto`, `ActivateRequest`
- `API_PATHS.usersInvite`, `API_PATHS.userResendInvite(id)`, `API_PATHS.authActivate`, `API_PATHS.authActivatePreview(token)`

## Acceptance criteria

1. Admin can invite a user; response includes a one-time activation URL; user row shows status `invited`.
2. Invited user cannot `POST /auth/login` until activated.
3. `GET /auth/activate?token=` returns name, email, role for a valid token; invalid/expired tokens fail with `INVITE_INVALID`.
4. `POST /auth/activate` with matching passwords ≥8 chars activates the user, returns JWT + user, and marks the invite used.
5. Reusing the same token after activation fails with `INVITE_INVALID`.
6. Resend invite invalidates the previous token and returns a new URL.
7. `/activate` UI matches `DS-AUTH-ACTIVATE` and no longer stubs the API.
8. Existing create-with-password (`POST /users`) still creates `active` users.

## Dependencies

- access-001, access-003, ui-001
- [design-system.md](../00-product/design-system.md) `DS-AUTH-ACTIVATE`

## Open questions

- None. Email delivery deferred; admin copies the link.
