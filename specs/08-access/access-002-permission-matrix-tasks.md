# Tasks: Permission matrix JSON + guard

| Field | Value |
|-------|-------|
| Spec | ./access-002-permission-matrix.md |
| Plan | ./access-002-permission-matrix-plan.md |

## Tasks

- [x] 1. Add `packages/config` with `permission-matrix.json` + helpers (depends: —)
- [x] 2. Rewire `PermissionsService` / `RolesService` to the matrix; drop Prisma authz reads (depends: 1)
- [x] 3. Guard 403 includes `details.required` and `details.requiredRole` (depends: 2)
- [x] 4. Unit tests: matrix grants, unknown role, Staff write → `FORBIDDEN_ROLE` (depends: 2, 3)
- [x] 5. Verify acceptance criteria in `access-002-permission-matrix.md` (depends: 1–4)

## Notes

Implement only listed tasks. Spec changes require re-approval.
