# Plan: CSV export

| Field | Value |
|-------|-------|
| Spec | ./bi-003-csv-export.md |
| Status | approved |

## Approach

Add `AnalyticsService.exportReport` building CSV strings from Prisma reads. Stream from controller. Wire download buttons on analytics page via `apiDownload`.

## Files / areas touched

- `packages/shared` — report type union + API path
- `apps/api/src/analytics/` — export logic, controller, tests
- `apps/web/src/app/analytics/page.tsx` — export buttons

## Test plan

| AC | Check |
|----|--------|
| 1 | Unit test property-occupancy headers + row count |
| 2 | Unit test client-activity headers + row count |
| 3 | `@RequirePermissions('analytics:reports')` on route |
