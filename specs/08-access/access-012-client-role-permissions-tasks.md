# Tasks: Client role & permissions

| Field | Value |
|-------|-------|
| Spec | ./access-012-client-role-permissions.md |
| Plan | ./access-012-client-role-permissions-plan.md |

## Tasks

- [x] 1. Matrix v1.1.0 + `client` role; extend ROLE_CODES / PermissionCode (depends: —)
- [x] 2. `RequireAnyPermissions` + guard support; RequestUser uses `clientId` (depends: 1, access-014)
- [x] 3. Clients GET list stays `clients:read`; GET/PATCH `:id` allow self-read/write with ownership check (depends: 2)
- [x] 4. Exclude `client` from staff create/role-assign pickers (depends: 1)
- [x] 5. Unit tests matrix + clients scoping (depends: 3)
- [x] 6. Verify acceptance criteria (depends: 5)

## Notes

Implement only listed tasks. Spec changes require re-approval. Depends on access-014 schema/session.
