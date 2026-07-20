# Plan: Maintenance requests + status sync

| Field | Value |
|-------|-------|
| Spec | ./property-003-maintenance.md |
| Status | implemented |

## Approach

Add `MaintenanceRequest` + `Property.statusBeforeMaintenance`. Nest endpoints under properties module; sync in a transaction. Grant `properties:maintenance:write` to admin/manager/staff. Minimal property detail page for UX.

## Files / areas touched

- `apps/api/prisma/schema.prisma` + migration
- `packages/config/permission-matrix.json`
- `packages/shared` — DTOs, status helpers, permission, API_PATHS
- `apps/api/src/properties/` — service/controller/tests
- `apps/web/src/app/properties/[id]/page.tsx` + table link
- module README backlog

## Risks

- Concurrent resolves — use transaction + re-count open requests
- Restoring Occupied vs Available — rely on stored prior status

## Cross-module impact

- Optional `assignedTo` → User id (Module 8); no Client dependency

## Test plan

| AC | Check |
|----|--------|
| 1–3 | Unit: create/resolve sync + multi-open |
| 4 | Matrix/guard: staff lacks properties:write |
| 5–6 | getById includes requests; smoke UI path optional |
