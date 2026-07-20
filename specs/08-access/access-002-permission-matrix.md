# Feature: Permission matrix JSON + guard

| Field | Value |
|-------|-------|
| Module | Access |
| Owner | Kalid Abdulkerim Behre |
| Status | implemented |
| Spec ID | access-002 |
| Priority | Must (SRS v1.0 §4.8, Module 8 first) |

## Goal

Make `packages/config/permission-matrix.json` the single source of truth for RBAC so every module's backend checks the matrix — no Prisma `role_permissions` and no hardcoded role logic.

## Out of scope

- Permission matrix admin UI — access-006
- Activate/deactivate user — access-003
- Self-service `PATCH /users/me` — access-004
- Login activity log — access-005
- NextAuth.js frontend swap (JWT bearer stays)

## Actors & permissions

Roles: `admin` | `manager` | `staff`. Unassigned / unknown role → empty permission set.

| Code | Admin | Manager | Staff |
|------|-------|---------|-------|
| `users:read` | yes | yes | no |
| `users:write` | yes | no | no |
| `roles:read` | yes | yes | no |
| `audit:read` | yes | yes | no |
| `files:read` | yes | yes | yes |
| `files:write` | yes | yes | no |
| `documents:read` | yes | yes | yes |
| `documents:write` | yes | yes | no |

Unauthorized write → HTTP 403 with `FORBIDDEN_ROLE`, `details.required` (missing permission codes), and `details.requiredRole` (lowest role that grants them).

## Data

`PermissionMatrix` is **not** a database table. Versioned JSON at `packages/config/permission-matrix.json`.

```json
{
  "version": "1.0.0",
  "roles": {
    "admin": ["users:read", "users:write", "..."],
    "manager": ["..."],
    "staff": ["..."]
  }
}
```

- `version` is semver; every change requires a coordinator-reviewed PR
- Consumed via `@opsflow/config` (workspace package until `packages/config` is split further)

### Migration notes

- Authorization reads **only** the JSON matrix
- Legacy Prisma `roles` / `permissions` / `role_permissions` tables are dropped in the single-org cleanup
- Existing `tenant_admin` / `member` users are remapped in access-001

## API / UI contract

No new public endpoints. Existing `@RequirePermissions` routes keep working; the guard resolves grants from the matrix.

### Guard

- Missing required permission → `403` `{ "error": { "code": "FORBIDDEN_ROLE", "message": "...", "details": { "required": ["documents:write"], "requiredRole": "manager" } } }`
- Unassigned role (`roleCode` null/empty) → empty grants → 403 on any `@RequirePermissions` route
- `GET /api/v1/roles` (existing) returns the three matrix roles and their permission arrays (not DB rows)

### UI

None in this feature (access-006).

## Acceptance criteria

1. `packages/config/permission-matrix.json` exists with `version` and `admin` / `manager` / `staff` permission lists as in the table above.
2. `PermissionsService.getPermissionsForRole` reads **only** the JSON — not Prisma `role_permissions`.
3. Unknown or unassigned role returns `[]`.
4. Staff (or a role lacking the permission) hitting an Admin-only action receives HTTP 403 `FORBIDDEN_ROLE` with `details.required` and `details.requiredRole`.
5. Document write still requires `documents:write` (Admin and Manager succeed; Staff is 403).
6. `GET /api/v1/roles` lists matrix roles, not leftover `tenant_admin` / `member` rows.

## Dependencies

- [specs/08-access/README.md](./README.md)
- [architecture.md — Auth & RBAC](../00-product/architecture.md)

## Open questions

- None. Status / `/users/me` / login activity wait for later access specs.
