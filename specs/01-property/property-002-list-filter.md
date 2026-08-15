# Feature: Property list / filter (TanStack Table)

| Field | Value |
|-------|-------|
| Module | Property |
| Owner | Abdulgeni Abdulaziz |
| Status | implemented |
| Spec ID | property-002 |
| Priority | Must (SRS v1.0 §4.1) |

## Goal

Users with `properties:read` can filter the property list by status, type, and date added, search by name, and sort columns — all without a full page reload.

## Out of scope

- Create/edit/archive UI already in property-001 (reuse; extend list only)
- Maintenance requests — property-003
- Occupancy — property-004
- Detail page / cross-module links — property-005
- Client-side-only filtering of the full dataset (server remains source of truth for page totals)

## Actors & permissions

Same as property-001: `properties:read` required for list. No new permission codes.

## Data

No schema changes. Uses `Property` from property-001 (`archivedAt IS NULL` still excluded from list).

## API / UI contract

### `GET /api/v1/properties` (extends property-001)

Query (all optional except pagination defaults):

| Param | Behavior |
|-------|----------|
| `page`, `pageSize` | unchanged |
| `status` | exact match to a `PropertyStatus` value; invalid → `400 VALIDATION_ERROR` |
| `type` | case-insensitive exact match on `type` |
| `q` | case-insensitive partial match on `name` (trim; empty ignored) |
| `createdFrom` | ISO date or datetime; `createdAt >=` start of day (UTC) if date-only |
| `createdTo` | ISO date or datetime; `createdAt <=` end of day (UTC) if date-only |
| `sort` | `createdAt` (default) \| `name` \| `status` \| `type` \| `updatedAt` \| `size` |
| `order` | `desc` (default) \| `asc` |

Response envelope unchanged. Filters combine with AND. Still excludes archived rows.

### UI

- Route: existing `/properties`
- **Design:** [design-system.md `DS-PROP-LIST`](../../00-product/design-system.md#ds-prop-list)
- Filter bar: search (`q`), Status select, Type select (Apply optional — refetch on change)
- TanStack Table columns: **Name, Address, Type, Status** (match Figma; hide Size/Updated until toggled in column picker)
- Primary action: gold “Add property” in `PageHeader`
- Pagination footer: “Showing X to Y of Z entries”
- Query keys: `['properties', { page, pageSize, status, type, q, createdFrom, createdTo, sort, order }]`
- Changing filters invalidates/refetches without full page reload

## Acceptance criteria

1. `GET /properties?status=Available` returns only Available non-archived rows; invalid status → `VALIDATION_ERROR`.
2. `q` matches name substrings case-insensitively; `type` exact (case-insensitive).
3. `createdFrom` / `createdTo` bound `createdAt`; out-of-range dates → empty page, not error (malformed ISO → `VALIDATION_ERROR`).
4. `sort` + `order` change result order; unknown sort → `VALIDATION_ERROR`.
5. Web filter apply and column sort update the table via TanStack Query without a full page reload.
6. Module AC: filtering by status and searching by name work in the same session as create (property-001).

## Dependencies

- property-001

## Open questions

- None.
