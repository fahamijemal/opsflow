# Plan: Overview KPI dashboard

| Field | Value |
|-------|-------|
| Spec | ./bi-001-overview-kpi.md |
| Status | approved |

## Approach

Nest `AnalyticsModule` with read-only Prisma aggregations. Add `analytics:read` to the permission matrix. Shared `AnalyticsOverviewDto` + `API_PATHS.analyticsOverview`. Web page with KPI cards.

## Files / areas touched

- `packages/config/permission-matrix.json`
- `packages/shared/src/index.ts`
- `apps/api/src/analytics/` — module, service, controller, tests
- `apps/api/src/app.module.ts`
- `apps/web/src/app/analytics/page.tsx`
- `apps/web/src/app/page.tsx`
- `specs/05-bi/README.md`

## Test plan

| AC | Check |
|----|--------|
| 1 | Service unit test with mocked counts |
| 2 | Staff role has `analytics:read` in matrix |
| 3 | Controller uses `@RequirePermissions('analytics:read')` |
