# Plan: Activate / deactivate user

| Field | Value |
|-------|-------|
| Spec | ./access-003-user-status.md |
| Status | approved |

## Approach

Add `User.status`. Make `JwtStrategy.validate` async: load user from Prisma, reject inactive, build `RequestUser` from DB. Reject inactive on login. Add `PATCH /users/:id/status` and surface status on the users UI.

## Files / areas touched

- `apps/api/prisma/schema.prisma` + migration `*_user_status`
- `packages/shared` — `UserStatus`, DTO fields, `API_PATHS.userStatus`
- `apps/api/src/foundation/auth/jwt.strategy.ts` — DB load + inactive check
- `apps/api/src/foundation/auth/auth.service.ts` — login inactive; AuthUserDto.status
- `apps/api/src/users/` — updateStatus + controller
- `apps/web/src/app/users/page.tsx` — status column + toggle
- Unit tests for status update + strategy/login behavior

## Risks

- Async Passport validate must inject PrismaService carefully (AuthModule already has Prisma)
- Self-deactivate guard must run before write

## Cross-module impact

- All authenticated routes inherit immediate revoke via JwtStrategy
- No permission-matrix change

## Test plan

| AC | Check |
|----|--------|
| 1 | migrate + seed; user.status === active |
| 2 | deactivate → same token GET /me → 401 USER_INACTIVE |
| 3 | login as inactive → 401 |
| 4 | reactivate → login + /me ok |
| 5 | staff PATCH status → 403 |
| 6 | admin PATCH own status → 400 |
| 7 | UI toggle |
| 8 | change role in DB; next request uses new grants without re-login |
