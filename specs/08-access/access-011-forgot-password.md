# Feature: Forgot password / reset via email

| Field | Value |
|-------|-------|
| Module | Access |
| Owner | Kalid Abdulkerim Behre |
| Status | implemented |
| Spec ID | access-011 |
| Priority | Should (closes ui-001 forgot-password deferral) |

## Goal

An active user who forgot their password can request a one-time reset link, set a new password (≥8 chars), and sign in — completing the `DS-AUTH-SIGNIN` “Forgot password?” affordance.

## Out of scope

- OAuth / social recovery
- SMS / TOTP
- Changing admin password reset via `PATCH /users/:id` (access-007 remains)
- Guaranteed email delivery / bounce handling

## Actors & permissions

| Actor | Can |
|-------|-----|
| Unauthenticated | `POST /auth/forgot-password`; `GET` / `POST /auth/reset-password` |
| Active user | Receive reset email / use reset link |
| Invited / inactive | No token created; request still returns generic success |
| Admin | Unchanged admin password set (access-007) |

## Data

### `PasswordReset` (new)

| Field | Type | Notes |
|-------|------|-------|
| id | UUID PK | |
| userId | UUID FK → User | |
| tokenLookup | text unique | SHA-256 of raw token |
| tokenHash | text | argon2 of raw token |
| expiresAt | timestamptz | default now + 1 hour |
| usedAt | timestamptz NULL | set on successful reset |
| createdAt | timestamptz | |

### Migration notes

- Add `password_resets` table + indexes on `userId`, `expiresAt`
- No backfill

## API / UI contract

Base path `/api/v1`. Envelope per [api-conventions.md](../00-product/api-conventions.md).

### `POST /api/v1/auth/forgot-password`

- Public
- Body: `{ "email": string }`
- Always `200 { "data": { "ok": true, "emailSent": boolean, "resetUrl"?: string } }` (no `404` for unknown email)
- If user exists and `status === "active"`:
  - Invalidate prior unused resets for that user
  - Create `PasswordReset` (1h TTL); raw token only in email / optional `resetUrl`
  - Attempt SMTP via MailService (`access-009` env)
  - `emailSent: true` only when transport accepts the message
  - When `emailSent` is `false`, include `resetUrl` (path or absolute via `WEB_ORIGIN`) so local/staging without SMTP still works
- If user missing / not active: `emailSent: false`, omit `resetUrl`
- Audit when a token is created: `user.password_reset_requested` (no token in metadata)
- Errors: `400 VALIDATION_ERROR` if email missing

### `GET /api/v1/auth/reset-password?token=`

- Public
- Valid unused non-expired token → `200 { "data": { "email": string, "expiresAt": string } }`
- Invalid / used / expired → `400 RESET_INVALID`

### `POST /api/v1/auth/reset-password`

- Public
- Body: `{ "token": string, "password": string }`
- Password ≥ 8 characters
- On success: set `passwordHash`, mark reset `usedAt`, invalidate other open resets for user, return `LoginResponseData` (same as login/activate)
- Audit: `user.password_reset` + `auth.login`
- Errors: `RESET_INVALID`, `VALIDATION_ERROR`

### UI

- **Design:** [design-system.md `DS-AUTH-SIGNIN`](../00-product/design-system.md#ds-auth-signin) — replace placeholder with link to `/login/forgot`
- `/login/forgot` — email form; on success show generic copy; if `resetUrl` present, show copyable link (no-SMTP fallback)
- `/login/reset?token=` — password + confirm; submit → store JWT / NextAuth bridge → `/dashboard`
- Auth layout matches activate/login cards

### Shared types

- `ForgotPasswordRequest`, `ForgotPasswordResponse`, `ResetPasswordPreviewDto`, `ResetPasswordRequest`
- `API_PATHS.authForgotPassword`, `authResetPassword`, `authResetPasswordPreview(token)`
- Audit actions: `user.password_reset_requested`, `user.password_reset`

## Acceptance criteria

1. Request with unknown email returns `200` with `ok: true` and no `resetUrl`.
2. Request for an active user creates a one-time token; with SMTP unset, `emailSent` is false and `resetUrl` is returned.
3. With SMTP configured, successful send sets `emailSent: true` (message contains reset URL).
4. Invited/inactive users do not get a usable token; response stays generic success without `resetUrl`.
5. `GET /auth/reset-password` returns email for a valid token; invalid tokens fail with `RESET_INVALID`.
6. `POST /auth/reset-password` with password ≥8 sets the new password, returns JWT, and rejects token reuse.
7. Login “Forgot password?” links to `/login/forgot`.
8. After reset, user can sign in with the new password.

## Dependencies

- access-007 (password rules), access-009 (SMTP), access-010 (session bridge on reset success), ui-001

## Open questions

- None.
