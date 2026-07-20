# Plan: User CRUD + role assignment

| Field | Value |
|-------|-------|
| Spec | ./access-001-user-crud-roles.md |
| Status | implemented |

## Approach

Add nullable `User.role` (`admin` / `manager` / `staff`) plus `phone` / `department`. Auth DTOs and JWT use the new codes; permissions come from the matrix (access-002). Move the Nest users module to `apps/api/src/users/`. Keep `PATCH /users/:id` for profile fields; add `PATCH /users/:id/role`. Create may omit role.

## Files / areas touched

- `apps/api/prisma/schema.prisma` + migration
- `apps/api/prisma/seed.ts`
- `packages/shared` — `RoleCode`, User DTO fields, `API_PATHS.userRole`
- `apps/api/src/users/` — moved module; role endpoint
- `apps/api/src/foundation/users/` — re-export
- `apps/api/src/foundation/auth/` — login/me/JWT `roleCode` nullable
- `apps/web/src/app/users/page.tsx`
- `specs/08-access/README.md` backlog

## Risks

- JWT still required `roleCode` truthy — allow null/empty for unassigned users
- Existing web/tests that hardcode `tenant_admin` / `member` must be updated
- `roleId` leftover FK must be nullable so unassigned users can be created

## Cross-module impact

- Document and other modules keep permission *codes*; only role *names* change
- `GET /api/v1/roles` already switched to matrix in access-002

## Test plan

| AC | Check |
|----|--------|
| 1–2 | Migration + seed; login admin has `roleCode === 'admin'` |
| 3 | Create without role; login as that user → 403 on `/users` or `/documents` |
| 4 | Admin PATCH role → stored role updates |
| 5 | Staff/Manager PATCH role → 403 `FORBIDDEN_ROLE` |
| 6 | Staff GET list 403; GET self 200 |
| 7 | `/users` page role options are admin/manager/staff/unassigned |
| 8 | Admin document write still allowed via matrix |
