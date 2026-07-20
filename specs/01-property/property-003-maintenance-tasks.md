# Tasks: Maintenance requests + status sync

| Field | Value |
|-------|-------|
| Spec | ./property-003-maintenance.md |
| Plan | ./property-003-maintenance-plan.md |

## Tasks

- [x] 1. Prisma MaintenanceRequest + statusBeforeMaintenance; matrix permission (depends: —)
- [x] 2. Shared types + API_PATHS (depends: —)
- [x] 3. Nest create/patch maintenance + getById relations + status sync (depends: 1, 2)
- [x] 4. Unit tests for sync rules and validation (depends: 3)
- [x] 5. Web `/properties/[id]` maintenance UI + table link (depends: 2, 3)
- [x] 6. Verify AC; mark property-003 implemented (depends: 1–5)

## Notes

Do not add occupancy or document aggregation.
