# Plan: User ↔ Client link

| Field | Value |
|-------|-------|
| Spec | ./access-014-user-client-link.md |
| Status | implemented |

## Approach

Add nullable `User.clientId` FK → `Client` with a unique constraint when set. Expose `clientId` on `AuthUserDto`, JWT payload, and `RequestUser`. Reject assigning `role=client` without `clientId` in user maintenance. Staff roles keep `clientId = null`.

## Files / areas touched

- `apps/api/prisma/schema.prisma` + migration `user_client_id`
- `apps/api/src/foundation/auth/jwt.config.ts`, `jwt.strategy.ts`, `current-user.decorator.ts`, `auth.service.ts`
- `packages/shared/src/index.ts` — `AuthUserDto.clientId`
- `apps/api/src/users/users.service.ts` — validate client role + uniqueness
- Unit tests for auth/users

## Risks

- Existing staff seeds must remain `clientId = null`
- Unique `clientId` races on concurrent register — rely on DB unique + 409

## Cross-module impact

- Module 2 Client remains source of truth; Access only stores the FK
- access-012 / access-013 depend on this column

## Test plan

- Schema: unique non-null `clientId`
- `GET /auth/me` returns `clientId` for linked user, `null` for staff
- Second user with same `clientId` → conflict
