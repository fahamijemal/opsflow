# Feature: Executive summary KPIs

| Field | Value |
|-------|-------|
| Module | Executive Decision Support |
| Owner | Abdulgeni Abdulaziz |
| Status | implemented |
| Spec ID | executive-001 |
| Priority | Must (SRS v1.0 §4.7) |

## Goal

Admin can open a single executive summary with top-line numbers aggregated live from Property, Client, Workflow, and Document modules.

## Out of scope

- Flagged items list — executive-002
- Executive notes — executive-003
- Manager/Staff access

## Actors & permissions

| Code | Granted to | Can |
|------|------------|-----|
| `executive:read` | admin | `GET /executive/summary` |

## API / UI contract

### API

`GET /api/v1/executive/summary` → `{ data: ExecutiveSummaryDto }`

| Field | Type | Notes |
|-------|------|-------|
| properties.total | number | Non-archived |
| properties.occupied | number | status = Occupied |
| properties.underMaintenance | number | status = Under Maintenance |
| clients.total | number | All clients |
| clients.active | number | status = Active |
| workflows.open | number | InProgress instances |
| workflows.total | number | All instances |
| documents.total | number | All documents |
| flagged.stalledWorkflows | number | Count matching executive-002 stalled rule |
| flagged.overdueMaintenance | number | Count matching executive-002 overdue rule |
| flagged.total | number | Sum of above |
| generatedAt | ISO string | |

### UI

- Route: `/executive`
- **Design:** [design-system.md `DS-EXEC-SUMMARY`](../../00-product/design-system.md#ds-exec-summary)
- KPI cards: PROPERTIES, ACTIVE CLIENTS, OPEN WORKFLOWS, COMPLETION RATE (%)
- TanStack Query key: `['executive', 'summary']`
- Link from `/dashboard` when user has `executive:read`

## Acceptance criteria

1. Summary returns correct counts from seed data.
2. Flagged counts match the flags endpoint totals.
3. Manager/Staff receive HTTP 403; no home link.

## Dependencies

- Modules 1, 2, 3, 4 — operational tables (read-only)
- Module 8 — permission matrix
