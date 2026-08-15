# Plan: Date range and category filters

| Field | Value |
|-------|-------|
| Spec | ./bi-004-date-range-filters.md |
| Status | approved |

## Approach

Add shared date-range parsing helpers and extend `AnalyticsService` methods. Refactor completion-rate bucketing to accept explicit `startDay`/`endDay`. Add `getPropertyOccupancyAnalytics`. Wire query params on controller routes. Update `/analytics` with date inputs and category selects.

## Files / areas touched

- `packages/shared` — DTOs, filter types, `API_PATHS` query builders
- `apps/api/src/analytics/` — service, controller, tests
- `apps/web/src/app/analytics/` — filter controls + occupancy section
- `specs/05-bi/README.md`

## Test plan

| AC | Check |
|----|--------|
| 1 | Service unit test custom from/to window + validation errors |
| 2 | Export tests with date + category filters |
| 3 | Occupancy breakdown overlap counts |
| 4 | `@RequirePermissions('analytics:reports')` on occupancy route |
