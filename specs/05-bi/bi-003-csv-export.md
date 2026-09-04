# Feature: CSV export

| Field | Value |
|-------|-------|
| Module | Business Intelligence |
| Owner | Faysel Nessro |
| Status | implemented |
| Spec ID | bi-003 |
| Priority | Should (SRS v1.0 §4.5) |

## Goal

Admin and Manager can download CSV reports for property occupancy and client contact activity.

## Out of scope

- ReportSnapshot persistence
- Custom date range filters — bi-004
- Staff access

## Actors & permissions

| Code | Granted to | Can |
|------|------------|-----|
| `analytics:reports` | admin, manager | `GET /analytics/export/:reportType` |

## API / UI contract

### API

`GET /api/v1/analytics/export/:reportType`

| reportType | Content |
|------------|---------|
| `property-occupancy` | All occupancy rows with property + client fields |
| `client-activity` | All contact log rows with client + author fields |

Response: `text/csv; charset=utf-8` with `Content-Disposition: attachment`.

CSV uses UTF-8 BOM, comma separator, RFC-style quoting. Header row included.

Invalid `reportType` → HTTP 400 `VALIDATION_ERROR`.

### UI

- Export buttons on `/analytics` when user has `analytics:reports`
- Uses authenticated `apiDownload` helper

## Acceptance criteria

1. `property-occupancy` CSV includes header row and one row per occupancy record.
2. `client-activity` CSV includes header row and one row per contact log.
3. Staff cannot call export (403) and see no export buttons.

## Dependencies

- bi-001 — analytics page
- Modules 1 & 2 — occupancy and contact log tables
