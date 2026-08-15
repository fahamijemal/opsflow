# Feature: Login activity log

| Field | Value |
|-------|-------|
| Module | Access |
| Owner | Kalid Abdulkerim Behre |
| Status | implemented |
| Spec ID | access-005 |
| Priority | Should (SRS v1.0 §4.8) |

## Goal

Record every login attempt against a known user (timestamp, success, IP) and expose that history on `GET /users/:id/login-activity`.

## Out of scope

- Permission matrix admin UI — access-006
- Password reset / lockout after failed attempts
- Geo/user-agent enrichment
- Logging attempts for emails that do not match a user (no `userId` to attach)
- NextAuth.js frontend swap

## Actors & permissions

Same read rule as `GET /users/:id`:

| Actor | Can |
|-------|-----|
| Admin / Manager (`users:read`) | List login activity for any user |
| Staff (or any authenticated user) | List **own** login activity only |
| Unauthenticated | 401 |

No new permission code.

## Data

Owning module: Access. See [domain-model.md](../00-product/domain-model.md) and [data-model.md](../00-product/data-model.md).

### `LoginActivity`

| Field | Type | Notes |
|-------|------|-------|
| id | UUID PK | |
| userId | UUID FK → User | Indexed with `createdAt` |
| success | boolean | `true` only when credentials are valid and the user is active |
| ipAddress | text NULL | Client IP from `X-Forwarded-For` (first hop) or socket address |
| createdAt | timestamptz | Attempt timestamp (SRS `timestamp`) |

### Migration notes

- Add `LoginActivity` under the Module 8 section of `schema.prisma`
- Index `(userId, createdAt DESC)`
- Failed login for a **known** email still inserts a row with `success = false` (wrong password or inactive)
- Unknown email: no row (cannot attach `userId`); response remains generic `INVALID_CREDENTIALS`

## API / UI contract

Base path `/api/v1`. Auth required on the list endpoint.

### Recording (side effect of `POST /api/v1/auth/login`)

After resolving the email to a user, insert `LoginActivity` **before** returning the token or throwing:

| Outcome | HTTP | `success` |
|---------|------|-----------|
| Valid credentials, active user | 200 | `true` |
| Wrong password, known email | 401 `INVALID_CREDENTIALS` | `false` |
| Valid password, inactive user | 401 `USER_INACTIVE` | `false` |
| Unknown email | 401 `INVALID_CREDENTIALS` | *(no row)* |

Existing `audit.record('auth.login')` on successful login is unchanged.

### `GET /api/v1/users/:id/login-activity`

- Query: `page` (1-based), `pageSize` (default 20, max 100)
- Newest first
- Unknown user → `404 USER_NOT_FOUND`
- Success `{ "data": LoginActivityDto[], "meta": { page, pageSize, total } }`

`LoginActivityDto`: `id`, `userId`, `success`, `ipAddress`, `createdAt` (ISO).

Route: declare `@Get(':id/login-activity')` alongside other `:id` routes.

### UI

- From `/users`, a “Login activity” link per row (visible when the viewer can read that user)
- Page `/users/[id]/login-activity`: timestamp, success/failure, IP
- TanStack Query key: `['users', id, 'login-activity', { page, pageSize }]`
- Staff can open their own history from `/profile` (link)

### Shared types

`LoginActivityDto`. `API_PATHS.userLoginActivity(id)`.

## Acceptance criteria

1. Successful login for an active user inserts `LoginActivity` with `success = true` and a timestamp.
2. Wrong password for a known email inserts `success = false` and still returns `401 INVALID_CREDENTIALS`.
3. Inactive user with valid password inserts `success = false` and returns `401 USER_INACTIVE`.
4. `GET /users/:id/login-activity` returns that user’s attempts newest-first, paginated.
5. Staff requesting another user’s activity receives `403 FORBIDDEN_ROLE`; Admin/Manager succeed; self succeeds.
6. Missing user id → `404 USER_NOT_FOUND`.
7. Web page lists attempts with timestamp, status, and IP.

## Dependencies

- access-001, access-003
- [specs/08-access/README.md](./README.md)

## Open questions

- None.
