# Plan: ReportSnapshot persistence

| Field | Value |
|-------|-------|
| Spec | ./bi-005-report-snapshot.md |
| Status | approved |

## Approach

Add `ReportSnapshot` Prisma model. Extend `AnalyticsService` to create snapshots by reusing existing overview/completion/occupancy/export builders. List/get/download endpoints under `/analytics/snapshots`. Analytics page gains save actions + a snapshots table.

## Files / areas touched

- `apps/api/prisma/schema.prisma` + migration
- `apps/api/src/analytics/*`
- `packages/shared/src/index.ts`
- `apps/web/src/app/(dashboard)/analytics/page.tsx`
- Specs + module README

## Risks

- Large CSV in jsonb — acceptable for internship seed volumes; no retention policy in v1

## Cross-module impact

- Read-only; FK to User only

## Test plan

- Unit: create overview + CSV snapshot; list omits dataJson; download CSV; invalid type
- Manual: save from analytics UI, list, download
