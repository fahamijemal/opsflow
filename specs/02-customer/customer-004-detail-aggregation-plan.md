# Plan: Client detail aggregation

| Field | Value |
|-------|-------|
| Spec | ./customer-004-detail-aggregation.md |
| Status | approved |

## Approach

Extend ClientsService.getById to include occupancy+property. Frontend fetches documents. Update OccupancyRecordDto or add ClientOccupancyDto in shared.

## Files

- packages/shared
- clients.service + tests
- clients/[id]/page.tsx
- README
