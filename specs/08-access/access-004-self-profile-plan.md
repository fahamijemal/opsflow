# Plan: Self-service profile

| Field | Value |
|-------|-------|
| Spec | ./access-004-self-profile.md |
| Status | approved |

## Approach

Add `UsersService.updateMe` and `PATCH /users/me` with no `@RequirePermissions`. Reuse profile field validation from `update`. Add a minimal `/profile` page.

## Files / areas touched

- `apps/api/src/users/users.service.ts` / `users.controller.ts`
- `packages/shared` — confirm `UpdateMeRequest` + `API_PATHS.usersMe`
- `apps/web/src/app/profile/page.tsx` + home link
- Unit test for updateMe

## Risks

- Route order: `me` vs `:id`

## Cross-module impact

- None

## Test plan

| AC | Check |
|----|--------|
| 1 | PATCH me as staff → 200 updated fields |
| 2 | empty body → 400 |
| 3 | role/status unchanged if sent |
| 4 | no token → 401 |
| 5 | inactive → 401 USER_INACTIVE |
| 6 | UI profile save |
