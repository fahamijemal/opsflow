# Feature: ReportSnapshot persistence

| Field | Value |
|-------|-------|
| Module | Business Intelligence |
| Owner | Faysel Nessro |
| Status | approved |
| Spec ID | bi-005 |
| Priority | Could (optional entity in SRS §4.5 / domain model) |

## Goal

Admin and Manager can save a point-in-time analytics report (KPI overview, completion chart, occupancy breakdown, or CSV export payload) as a `ReportSnapshot`, list past snapshots, and re-download CSV snapshots.

## Out of scope

- Automatic scheduled snapshots
- Editing or deleting snapshots (append-only)
- Staff create/list (Staff keeps live overview only)
- Writing into Property / Client / Document operational tables

## Actors & permissions

| Code | Granted to | Can |
|------|------------|-----|
| `analytics:reports` | admin, manager | Create, list, get, download snapshots |

## Data

### `ReportSnapshot` (new)

| Field | Type | Notes |
|-------|------|-------|
| id | UUID PK | |
| reportType | text | See allowed values below |
| generatedByUserId | UUID FK → User | |
| dateRange | jsonb | `{ from: string \| null, to: string \| null, days?: 30 \| 90 }` |
| dataJson | jsonb | Report payload (DTO or `{ format: "csv", filename, csv }`) |
| createdAt | timestamptz | |

### Allowed `reportType`

| Value | `dataJson` shape |
|-------|------------------|
| `overview` | `AnalyticsOverviewDto` |
| `workflow-completion` | `WorkflowCompletionRateDto` |
| `property-occupancy` | `PropertyOccupancyAnalyticsDto` |
| `property-occupancy-export` | `{ format: "csv", filename, csv }` |
| `client-activity-export` | `{ format: "csv", filename, csv }` |

### Migration notes

- Add `report_snapshots` + indexes on `reportType`, `generatedByUserId`, `createdAt`

## API / UI contract

### `POST /api/v1/analytics/snapshots`

- Requires `analytics:reports`
- Body: `{ reportType, from?, to?, days?, propertyStatus?, logType? }`
- Server re-runs the matching analytics/export query and persists the result
- Response `201 { "data": ReportSnapshotDto }`
- Errors: `400 VALIDATION_ERROR`

### `GET /api/v1/analytics/snapshots`

- Requires `analytics:reports`
- Query: `page`, `pageSize`, optional `reportType`
- Response paginated list **without** `dataJson` (list item DTO)

### `GET /api/v1/analytics/snapshots/:id`

- Requires `analytics:reports`
- Full `ReportSnapshotDto` including `dataJson`
- Missing → `404 SNAPSHOT_NOT_FOUND`

### `GET /api/v1/analytics/snapshots/:id/download`

- Requires `analytics:reports`
- Only for `*-export` types; returns stored CSV with attachment headers
- Non-CSV snapshot → `400 VALIDATION_ERROR`

### UI (`/analytics`)

- For users with `analytics:reports`: “Save snapshot” next to overview (managers), completion chart, occupancy, and each CSV export
- “Saved snapshots” table: type, range, author, created; View (JSON summary) / Download (CSV types)

## Acceptance criteria

1. Creating a snapshot stores `reportType`, generator, `dateRange`, and `dataJson` matching the live query at save time.
2. List returns newest-first pages without embedding full `dataJson`.
3. Get-by-id returns full payload; unknown id → `404`.
4. CSV snapshot download returns the stored CSV bytes.
5. Staff cannot create/list snapshots (403) and see no snapshot UI.
6. Live analytics endpoints remain unchanged (snapshots are additive).

## Dependencies

- bi-001–bi-004

## Open questions

- None.
