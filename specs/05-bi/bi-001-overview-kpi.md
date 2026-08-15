# Feature: Overview KPI dashboard

| Field | Value |
|-------|-------|
| Module | Business Intelligence |
| Owner | Faysel Nessro |
| Status | implemented |
| Spec ID | bi-001 |
| Priority | Must (SRS v1.0 §4.5) |

## Goal

Admin, Manager, and Staff can open an analytics overview showing headline KPI numbers aggregated live from operational tables.

## Out of scope

- Workflow completion-rate chart — bi-002
- CSV export — bi-003
- Date range filters — bi-004
- Property occupancy breakdown endpoint — bi-004 / separate endpoint
- ReportSnapshot caching table
- Writes into operational modules

## Actors & permissions

| Code | Granted to | Can |
|------|------------|-----|
| `analytics:read` | admin, manager, staff | `GET /analytics/overview` |

## API / UI contract

### API

`GET /api/v1/analytics/overview` → `{ data: AnalyticsOverviewDto }`

`AnalyticsOverviewDto`:

| Field | Type | Notes |
|-------|------|-------|
| properties.total | number | Non-archived properties only |
| properties.byStatus | `{ status, count }[]` | All `PropertyStatus` values; zero-filled |
| clients.total | number | All clients |
| clients.active | number | `status = Active` |
| workflows.open | number | `status = InProgress` |
| workflows.total | number | All instances |
| documents.total | number | All documents |
| generatedAt | ISO string | Server timestamp |

### UI

- Route: `/analytics`
- **Design:** [design-system.md `DS-ANALYTICS`](../../00-product/design-system.md#ds-analytics)
- KPI cards: PROPERTIES (total), ACTIVE CLIENTS, OPEN WORKFLOWS, DOCUMENTS
- Date filter dropdown top-right (Last 30 / 90 days — bi-004)
- TanStack Query key: `['analytics', 'overview']`
- Link from `/dashboard` when user has `analytics:read`

## Acceptance criteria

1. Overview returns correct counts from seed data (properties by status, active clients, open workflows, documents).
2. Staff with `analytics:read` can load `/analytics` and see KPI cards.
3. User without `analytics:read` gets HTTP 403 on the API and no home link.

## Dependencies

- Module 8 — permission matrix
- Modules 1–4 — operational tables (read-only)
