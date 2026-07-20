# Plan: Property CRUD + archive

| Field | Value |
|-------|-------|
| Spec | ./property-001-crud-archive.md |
| Status | implemented |

## Approach

Add `Property` to the shared Prisma schema with soft-delete via `archivedAt`. Expose Nest module at `apps/api/src/properties/` with list/get/create/patch/delete. Grant `properties:read|write|delete` via the permission matrix. Web page at `/properties` mirrors the documents pattern (TanStack Query + table + form).

## Files / areas touched

- `apps/api/prisma/schema.prisma` + migration
- `packages/config/permission-matrix.json`
- `packages/shared` — `PropertyDto`, status helpers, permission codes, `API_PATHS.properties`
- `apps/api/src/properties/` — module, controller, service, unit tests
- `apps/api/src/app.module.ts` — import PropertiesModule
- `apps/web/src/app/properties/page.tsx` (+ table component if useful)
- `apps/web/src/app/page.tsx` — nav link
- `specs/01-property/README.md` — backlog status

## Risks

- Manager must not get `properties:delete` — verify matrix and DELETE guard
- Soft-delete vs `Decommissioned` status: archive uses `archivedAt` only; status remains independent

## Cross-module impact

- Document polymorphic links may reference Property IDs later (property-005 / document-003 already allows type `Property`)
- No Client/Occupancy tables yet

## Test plan

| AC | Check |
|----|--------|
| 1 | Unit: create → list includes row; default status Available |
| 2 | Unit: patch status; invalid status → VALIDATION_ERROR |
| 3 | Unit: archive hides from list; get-by-id still works |
| 4 | Guard/matrix: staff lacks write/delete |
| 5 | Manual/smoke: create on `/properties` refreshes table |
| 6 | Grep properties module for role string literals — none |
