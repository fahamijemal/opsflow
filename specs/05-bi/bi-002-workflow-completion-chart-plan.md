# Plan: Workflow completion-rate chart

| Field | Value |
|-------|-------|
| Spec | ./bi-002-workflow-completion-chart.md |
| Status | approved |

## Approach

Extend `AnalyticsService` with date-bucketed aggregation over `WorkflowInstance`. Add controller route gated by `analytics:reports`. Install Recharts on web; chart component on `/analytics` for admin/manager only.

## Files / areas touched

- `packages/shared` — DTOs + `API_PATHS`
- `apps/api/src/analytics/` — service, controller, tests
- `apps/web/package.json` — recharts
- `apps/web/src/app/analytics/` — chart + day toggle
- `specs/05-bi/README.md`

## Test plan

| AC | Check |
|----|--------|
| 1 | Service unit test buckets started/completed/rate |
| 2 | UI gated on `analytics:reports` |
| 3 | Controller `@RequirePermissions('analytics:reports')` |
