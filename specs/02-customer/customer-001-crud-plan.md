# Plan: Client CRUD

| Field | Value |
|-------|-------|
| Spec | ./customer-001-crud.md |
| Status | implemented |

## Approach

Add `Client` to Prisma. Nest module at `apps/api/src/clients/`. Matrix `clients:read|write`. Web `/clients` mirrors properties/documents pattern. Store email lowercased for uniqueness.

## Files / areas touched

- prisma schema + migration
- permission-matrix.json
- packages/shared
- apps/api/src/clients/
- apps/web/src/app/clients/
- home page link
- module README backlog

## Risks

- Email uniqueness race — catch Prisma P2002 → EMAIL_TAKEN

## Cross-module impact

- Unlocks property-004 OccupancyRecord `clientId`
- Document can link `Client` (already in union)

## Test plan

| AC | Check |
|----|--------|
| 1–3 | Unit create/list/q/patch/duplicate |
| 4 | Matrix staff lacks write |
| 5 | Grep clients module for role literals |
