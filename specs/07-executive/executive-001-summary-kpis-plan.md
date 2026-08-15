# Plan: Executive summary KPIs

| Field | Value |
|-------|-------|
| Spec | ./executive-001-summary-kpis.md |
| Status | approved |

## Approach

Add `ExecutiveModule` with `ExecutiveService.getSummary` reading Property/Client/Workflow/Document tables plus inline flag counts. Gate with `executive:read` on admin only.

## Files / areas touched

- `packages/config/permission-matrix.json`
- `packages/shared` — DTOs, API paths, PermissionCode
- `apps/api/src/executive/`
- `apps/web/src/app/executive/page.tsx`
- `apps/web/src/app/page.tsx`

## Test plan

| AC | Check |
|----|--------|
| 1 | Service unit test summary counts |
| 2 | Flag counts align with getFlags |
| 3 | `@RequirePermissions('executive:read')` |
