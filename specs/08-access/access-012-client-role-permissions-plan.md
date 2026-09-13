# Plan: Client role & permissions

| Field | Value |
|-------|-------|
| Spec | ./access-012-client-role-permissions.md |
| Status | implemented |

## Approach

Bump `permission-matrix.json` to `1.1.0` and add role `client` with the codes from the spec. Extend `ROLE_CODES` / `PermissionCode` in `@opsflow/config` and `@opsflow/shared`. Keep staff role permission arrays identical to v1.0.0. Add `RequireAnyPermissions` so endpoints can accept `clients:read` **or** `clients:self:read`. Enforce ownership in Clients module (`user.clientId === :id`) without hardcoding role names for authorization beyond matrix + ownership helpers.

## Files / areas touched

- `packages/config/permission-matrix.json`, `packages/config/src/index.ts`
- `packages/shared/src/index.ts` — new permission codes + `client` role
- `apps/api/src/foundation/auth/permissions.guard.ts` — any-of support
- `apps/api/src/clients/clients.controller.ts`, `clients.service.ts` — list 403 for self-only; get/patch own id
- Matrix UI / roles list picks up `client` automatically via `listMatrixRoles`
- Staff assignable roles in users UI remain admin/manager/staff only

## Risks

- `requiredRoleFor` must not treat `client` as a staff escalation target
- New permission codes unused by staff until Module 9 — OK, additive only on `client`

## Cross-module impact

- Owning modules enforce scoping (customer, service, workflow, document, property) when those features land
- Depends on access-014 for `clientId` on the request user

## Test plan

- Matrix version `1.1.0`; staff arrays unchanged vs v1.0.0
- Client JWT cannot `GET /clients` (403); `GET /clients/:ownId` 200 with `clients:self:read`
- Permissions guard any-of unit tests
