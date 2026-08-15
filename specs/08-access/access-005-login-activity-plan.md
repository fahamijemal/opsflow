# Plan: Login activity log

| Field | Value |
|-------|-------|
| Spec | ./access-005-login-activity.md |
| Status | approved |

## Approach

Add Prisma `LoginActivity`. `AuthService.login` records an attempt whenever the email matches a user, then continues existing success/error paths. `UsersService` exposes paginated history on `GET /users/:id/login-activity` using the same self-or-`users:read` gate as `GET /users/:id`.

## Files / areas touched

- `apps/api/prisma/schema.prisma` + migration `add_login_activity`
- `packages/shared` — `LoginActivityDto`, `API_PATHS.userLoginActivity`
- `apps/api/src/foundation/auth/auth.service.ts` + controller (client IP) + tests
- `apps/api/src/users/users.service.ts` + controller + tests
- `apps/web/src/app/users/[id]/login-activity/page.tsx`
- `apps/web/src/app/users/page.tsx`, `apps/web/src/app/profile/page.tsx`

## Risks

- Recording must not change the public login error codes (still generic `INVALID_CREDENTIALS` for unknown email / bad password).
- IP from `X-Forwarded-For` is best-effort behind a proxy; local/dev may be `::1`.

## Cross-module impact

- None. Module 8 owns `LoginActivity`. Other modules do not read this table.

## Test plan

| AC | Check |
|----|--------|
| 1–3 | `AuthService` unit tests: success / bad password / inactive |
| 4, 6 | `UsersService.listLoginActivity` pagination + 404 |
| 5 | Controller reuses `assertCanReadUser` (existing guard tests cover `users:read`) |
| 7 | Manual: `/users/:id/login-activity` after a login |
