# Feature: Date range and category filters

| Field | Value |
|-------|-------|
| Module | Business Intelligence |
| Owner | Faysel Nessro |
| Status | implemented |
| Spec ID | bi-004 |
| Priority | Should (SRS v1.0 §4.5) |

## Goal

Admin and Manager can filter analytics reports by UTC calendar date range and optional category, including custom chart windows, filtered CSV exports, and an occupancy breakdown endpoint.

## Out of scope

- ReportSnapshot persistence
- Overview KPI date filtering (headline counts stay live/current — bi-001)
- Staff access to filtered reports or occupancy breakdown

## Date range rules

- Query params `from` and `to` are inclusive UTC calendar days (`YYYY-MM-DD`).
- Both must be supplied together; supplying only one → HTTP 400 `VALIDATION_ERROR`.
- `from` must be ≤ `to`.
- Span ≤ **366** days.
- When `from`/`to` are omitted on completion-rate, preset `days=30|90` (default `30`) applies as in bi-002.
- When `from`/`to` are omitted on export/occupancy, no date filter is applied (all rows).

## Category filters

| Endpoint / export | Param | Values |
|-------------------|-------|--------|
| `property-occupancy` export | `propertyStatus` | Any `PropertyStatus`; omit = all |
| `client-activity` export | `logType` | `call` \| `meeting` \| `email`; omit = all |

Invalid category value → HTTP 400 `VALIDATION_ERROR`.

## Actors & permissions

| Code | Granted to | Can |
|------|------------|-----|
| `analytics:reports` | admin, manager | Filtered completion chart, exports, occupancy breakdown |

## API / UI contract

### API — completion rate (extends bi-002)

`GET /api/v1/analytics/workflows/completion-rate?days=30|90`  
`GET /api/v1/analytics/workflows/completion-rate?from=YYYY-MM-DD&to=YYYY-MM-DD`

→ `{ data: WorkflowCompletionRateDto }`

Response always includes `from`, `to` (inclusive range used). When preset `days` is used, `days` is also set (`30` \| `90`).

### API — property occupancy breakdown

`GET /api/v1/analytics/properties/occupancy?from=&to=` (date params optional)

→ `{ data: PropertyOccupancyAnalyticsDto }`

| Field | Type | Notes |
|-------|------|-------|
| from | string \| null | Filter start when provided |
| to | string \| null | Filter end when provided |
| totalRecords | number | Occupancy rows overlapping the range (or all when no range) |
| startedInRange | number | `startDate` within range |
| endedInRange | number | `endDate` within range (non-null only) |
| byPropertyStatus | `{ status, count }[]` | Distinct properties with overlapping occupancy, grouped by current property status; zero-filled |
| generatedAt | ISO string | |

Overlap rule: `startDate ≤ to` AND (`endDate` IS NULL OR `endDate ≥ from`). When no range, all records count.

### API — CSV export (extends bi-003)

`GET /api/v1/analytics/export/:reportType?from=&to=&propertyStatus=&logType=`

Same CSV format as bi-003; rows filtered by date/category before serialization.

### UI

- `/analytics` (admin/manager only for filtered sections):
  - Completion chart: keep 30/90 toggles; add optional **From** / **To** date inputs. Custom range takes precedence when both set.
  - Export section: date inputs + category `<select>` per report type.
  - Occupancy breakdown section: optional date range + KPI cards from occupancy endpoint.
- TanStack Query keys include filter params, e.g. `['analytics', 'workflow-completion-rate', { days, from, to }]`.

## Acceptance criteria

1. Completion-rate API accepts `from`/`to` and returns daily points for that inclusive window; invalid range → 400.
2. Export endpoints honor date and category filters; filtered CSV row count matches query constraints in unit tests.
3. Occupancy breakdown returns correct counts for seed overlap scenarios.
4. Staff cannot access filtered endpoints (403) and see no filter UI.

## Dependencies

- bi-001 — analytics page shell
- bi-002 — completion-rate chart
- bi-003 — CSV export
- Modules 1 & 2 — occupancy and contact log tables
