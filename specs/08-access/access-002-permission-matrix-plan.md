# Plan: Permission matrix JSON + guard

| Field | Value |
|-------|-------|
| Spec | ./access-002-permission-matrix.md |
| Status | implemented |

## Approach

Add workspace package `@opsflow/config` that exports the versioned matrix and helpers (`getPermissionsForRole`, `requiredRoleFor`). Rewire `PermissionsService` and `RolesService` to those helpers. Enrich `PermissionsGuard` 403 body with `requiredRole`.

## Files / areas touched

- `packages/config/permission-matrix.json`
- `packages/config/` package entry
- `apps/api` dependency on `@opsflow/config`
- `apps/api/src/foundation/auth/permissions.service.ts`
- `apps/api/src/foundation/auth/permissions.guard.ts` (+ spec)
- `apps/api/src/foundation/roles/roles.service.ts`
- `apps/api/prisma/seed.ts` — stop treating DB role_permissions as authz source

## Risks

- JSON import path differs between `src` and `dist` — load from package root via compiled `../permission-matrix.json`
- Document module must keep using permission codes, not role names

## Cross-module impact

- Every `@RequirePermissions` route now resolves via the matrix
- access-001 consumes the same role codes (`admin` / `manager` / `staff`)

## Test plan

| AC | Check |
|----|--------|
| 1 | File present; version + three roles |
| 2–3 | Unit: admin has `users:write`; staff does not; null/unknown → `[]` |
| 4 | Guard spec: staff + `documents:write` → 403 with `requiredRole` |
| 5 | Existing document write permission code unchanged |
| 6 | RolesService returns matrix roles only |
