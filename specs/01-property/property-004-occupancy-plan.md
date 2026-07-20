# Plan: Occupancy history

| Field | Value |
|-------|-------|
| Spec | ./property-004-occupancy.md |
| Status | implemented |

## Approach

Add OccupancyRecord with FKs to Property and Client. Nest endpoints in properties module; sync status with maintenance open-count check. Extend property detail UI.

## Files

- prisma + migration
- packages/shared
- properties service/controller + occupancy controller
- properties/[id] page
- tests + README

## Risks

- Occupancy vs maintenance status races — check open maintenance before Available restore
