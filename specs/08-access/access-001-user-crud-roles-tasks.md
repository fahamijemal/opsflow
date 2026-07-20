# Tasks: User CRUD + role assignment

| Field | Value |
|-------|-------|
| Spec | ./access-001-user-crud-roles.md |
| Plan | ./access-001-user-crud-roles-plan.md |

## Tasks

- [x] 1. Shared types: `RoleCode`, User DTO `name`/`phone`/`department`, optional create `roleCode`, `API_PATHS.userRole` (depends: —)
- [x] 2. Prisma `User.role` / `phone` / `department`; nullable `roleId`; backfill migration; seed admin (depends: 1)
- [x] 3. Move users module to `apps/api/src/users/`; add `PATCH /users/:id/role`; create-without-role; self GET (depends: 2)
- [x] 4. Auth login/me/JWT accept null role; permissions from matrix (depends: 2)
- [x] 5. Web `/users`: new roles, optional unassigned, admin role assign (depends: 3)
- [x] 6. Unit tests + verify ACs; mark access-001/002 implemented in module README (depends: 3–5)

## Notes

Implement only listed tasks. Do not add status, `/users/me`, or login activity. Spec changes require re-approval.
