# Feature: User CRUD + role assignment

| Field | Value |
|-------|-------|
| Module | Access |
| Owner | Kalid Abdulkerim Behre |
| Status | implemented |
| Spec ID | access-001 |
| Priority | Must (SRS v1.0 §4.8) |

## Goal

Replace foundation `tenant_admin` / `member` with Admin / Manager / Staff, store role on `User`, and expose Module 8 user list/create/get plus `PATCH /users/:id/role`. A newly created user with no role cannot access any module until a role is assigned.

## Out of scope

- `PATCH /users/:id/status` activate/deactivate — access-003
- `PATCH /users/me` self-service — access-004
- Login activity — access-005
- Permission matrix UI — access-006
- NextAuth.js frontend swap
- Dashboard shell at `app/(dashboard)/admin/` — keep `/users` until the shell exists

## Actors & permissions

Until access-003, status is always active. Permissions come from access-002.

| Actor | Can |
|-------|-----|
| Admin (`users:write`) | List, create, get any user, assign any role |
| Manager (`users:read`) | List and get users; cannot `PATCH .../role` |
| Staff | Get **own** profile only (`GET /users/:id` when `id` is self); no list, no role change |
| Unassigned role | Login/`me` succeed with empty permissions; any `@RequirePermissions` route is 403 |

## Data

Owning module: Access. See [domain-model.md](../00-product/domain-model.md).

### `User` (additions / changes)

| Field | Type | Notes |
|-------|------|-------|
| id | UUID PK | existing |
| email | text unique | existing |
| passwordHash | text | existing; never in DTO |
| displayName | text | stored name (SRS `name`); DTO exposes `name` and `displayName` |
| phone | text NULL | new |
| department | text NULL | new |
| role | text NULL | `admin` \| `manager` \| `staff` \| null (unassigned) |
| isPlatformAdmin | boolean | keep; not settable via user APIs |
| createdAt / updatedAt | timestamptz | existing |

### Migration notes

- Add `role`, `phone`, `department`
- Backfill (one-time): `tenant_admin` → `admin`, `member` → `staff`
- Drop multi-tenant `tenant_id` / DB `roles` tables in the single-org cleanup migration
- Seed dev user as `admin` + platform admin
- Seed optional manager user is not required
- Nest users module lives at `apps/api/src/users/` (architecture); foundation re-exports

## API / UI contract

Base path `/api/v1`. Auth required. Envelope per [api-conventions.md](../00-product/api-conventions.md).

### `GET /api/v1/users`

- Requires `users:read`
- Query: `page`, `pageSize`
- `{ "data": AuthUserDto[], "meta" }`

### `POST /api/v1/users`

- Requires `users:write`
- Body: `email`, `password`, `displayName` (or `name`), optional `phone`, `department`, optional `roleCode`
- Omitting `roleCode` stores `role` null
- `isPlatformAdmin` always false
- `201 { "data": AuthUserDto }`
- Errors: `400 VALIDATION_ERROR`, `409 EMAIL_TAKEN`, `403 FORBIDDEN_ROLE`

### `GET /api/v1/users/:id`

- Allowed if caller has `users:read` **or** `id === caller`
- Else 403 `FORBIDDEN_ROLE` (required `users:read`) or 404 `USER_NOT_FOUND`

### `PATCH /api/v1/users/:id`

- Requires `users:write`
- Body: optional `displayName` / `name`, `phone`, `department`, `password`
- Must **not** accept `roleCode` (use the role endpoint)
- Cannot set `isPlatformAdmin`

### `PATCH /api/v1/users/:id/role`

- Requires `users:write`
- Body: `{ "roleCode": "admin" \| "manager" \| "staff" }`
- Sets `User.role`; next request uses new matrix grants (JWT still carries old `roleCode` until re-login — `me` and permission checks that load the user from DB must use the stored role). Guard uses JWT `roleCode` today; **`GET /auth/me` and UsersService load from DB**. For immediate revoke-on-next-request of *permissions*, the guard must resolve role from DB (access-003 will do the same for status). This feature: **PermissionsGuard / JwtStrategy keep JWT role**; assigning a role takes effect on the **next login**. Creating a user with null role means that user has empty JWT grants after they log in.
- `200 { "data": AuthUserDto }`

### AuthUserDto

```json
{
  "id": "uuid",
  "email": "admin@dev.local",
  "name": "Dev Admin",
  "displayName": "Dev Admin",
  "phone": null,
  "department": null,
  "roleCode": "admin",
  "permissions": ["users:read", "users:write"],
  "isPlatformAdmin": true
}
```

`roleCode` may be `null`. `permissions` always from the matrix for that role.

### UI

- Route: `/admin/users`
- **Design:** [design-system.md `DS-USER-LIST`](../../00-product/design-system.md#ds-user-list)
- PageHeader: “Users”, subtitle, gold “Add user”
- TanStack Table columns: Name, Department, Role, Status
- Create form: name, email, password, optional phone/department, optional role
- Admin: per-row role select calling `PATCH /users/:id/role`
- TanStack Query keys: `['users', { page, pageSize }]`, `['users', userId]`, `['roles']`

### Shared types

`RoleCode = 'admin' | 'manager' | 'staff'`. `CreateUserRequest.roleCode` optional. `API_PATHS.userRole(id)`.

## Acceptance criteria

1. Migration adds `role`, `phone`, `department`; existing `tenant_admin` users become `admin`, `member` become `staff`.
2. Seeded dev user is `admin` with matrix permissions (including `users:write`).
3. `POST /users` without `roleCode` creates `role` null; that user after login has empty permissions and receives 403 on protected module routes.
4. Admin can `PATCH /users/:id/role` to `admin` \| `manager` \| `staff`.
5. Manager or Staff calling `PATCH /users/:id/role` receives 403 `FORBIDDEN_ROLE` with `requiredRole: "admin"`.
6. Staff `GET /users` is 403; Staff `GET /users/:ownId` succeeds.
7. Web `/users` create + role select use the new codes; list shows assigned role.
8. Document upload still works for Admin; Staff still cannot `POST /documents`.

## Dependencies

- access-002 (matrix + guard)
- [specs/08-access/README.md](./README.md)

## Open questions

- None. Immediate revoke-without-relogin is access-003 (status). Role change effective on next login is acceptable for this slice.
