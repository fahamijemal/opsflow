# Feature: Property CRUD + archive

| Field | Value |
|-------|-------|
| Module | Property |
| Owner | Abdulgeni Abdulaziz |
| Status | implemented |
| Spec ID | property-001 |
| Priority | Must (SRS v1.0 §4.1) |

## Goal

Admin and Manager can create, edit, and list institutional property records; Admin can soft-delete (archive). Staff can list and view only. Creating a property shows it in the list without a full page reload.

## Out of scope

- Rich TanStack filters (status/type/date) — property-002 (basic paginated list is in scope here)
- Maintenance requests + property status sync — property-003
- Occupancy history — property-004
- Detail page with linked documents/clients — property-005
- Dashboard shell / sidebar; this feature adds `/properties` that plugs into the shell later

## Actors & permissions

Permissions live in `packages/config/permission-matrix.json` (access-002). No hardcoded role checks.

| Role | Can |
|------|-----|
| Admin | Create, list, get, update, archive (soft-delete) |
| Manager | Create, list, get, update — **cannot** archive |
| Staff | List and get only |

| Code | Granted to |
|------|------------|
| `properties:read` | admin, manager, staff |
| `properties:write` | admin, manager |
| `properties:delete` | admin |

Unauthorized action → HTTP 403 with `FORBIDDEN_ROLE`.

## Data

Owning module: Property. See [domain-model.md](../00-product/domain-model.md).

### `Property`

| Field | Type | Notes |
|-------|------|-------|
| id | UUID PK | |
| name | text | Required, trimmed, 1–200 chars |
| address | text | Required, trimmed, 1–500 chars |
| type | text | Required, trimmed, 1–64 chars (free text; no enum in SRS) |
| size | decimal | Required, > 0 (unitless numeric area from form) |
| status | text | One of `Available` \| `Occupied` \| `Under Maintenance` \| `Decommissioned`; default `Available` on create |
| archivedAt | timestamptz NULL | Set by soft-delete; null = active |
| createdAt / updatedAt | timestamptz | |

Indexes: `(status)`, `(createdAt DESC)`, `(archivedAt)`, `(name)`.

### Migration notes

- Add `Property` under a commented Property Management section in `schema.prisma`
- Add permission codes to the matrix for admin/manager/staff as above
- Do **not** add `MaintenanceRequest` or `OccupancyRecord` in this feature

## API / UI contract

Base path `/api/v1`. Auth required. Envelope per [api-conventions.md](../00-product/api-conventions.md).

### `GET /api/v1/properties`

- Requires `properties:read`
- Query: `page`, `pageSize` (default 20, max 100)
- Returns non-archived rows only (`archivedAt IS NULL`), newest first
- `{ "data": PropertyDto[], "meta" }`

### `GET /api/v1/properties/:id`

- Requires `properties:read`
- Returns property even if archived (so callers can inspect archives)
- `404 PROPERTY_NOT_FOUND` if missing

### `POST /api/v1/properties`

- Requires `properties:write`
- Body: `name`, `address`, `type`, `size`, optional `status` (default `Available`)
- `201 { "data": PropertyDto }`
- Errors: `400 VALIDATION_ERROR`, `403 FORBIDDEN_ROLE`

### `PATCH /api/v1/properties/:id`

- Requires `properties:write`
- Body: any subset of `name`, `address`, `type`, `size`, `status`
- Cannot clear `archivedAt` (no unarchive in this feature)
- Archived properties may still be patched (Admin/Manager) until a later restore flow exists
- `200 { "data": PropertyDto }`
- `404 PROPERTY_NOT_FOUND`

### `DELETE /api/v1/properties/:id`

- Requires `properties:delete`
- Soft-delete: sets `archivedAt = now()`; does not destroy the row
- Idempotent if already archived
- `200 { "data": PropertyDto }`
- `404 PROPERTY_NOT_FOUND`

### PropertyDto

```json
{
  "id": "uuid",
  "name": "HQ Building A",
  "address": "123 Main St",
  "type": "Office",
  "size": 1200.5,
  "status": "Available",
  "archivedAt": null,
  "createdAt": "ISO-8601",
  "updatedAt": "ISO-8601"
}
```

### UI

- Route: `apps/web/src/app/properties/page.tsx` (moves under `(dashboard)/properties/` when shell exists)
- Create form (name, address, type, size, status) when caller has `properties:write`
- Paginated table: Name, Address, Type, Size, Status, Updated
- Edit inline or via row form when `properties:write`
- Archive button when `properties:delete`
- TanStack Query keys: `['properties', { page, pageSize }]`, invalidate on create/update/archive
- Home page link when `properties:read`

## Acceptance criteria

1. Admin/Manager can `POST` a property with name, address, type, size; it appears in `GET /properties` with status `Available` (or the provided status).
2. `PATCH` updates the allowed fields; invalid status → `400 VALIDATION_ERROR`.
3. Admin `DELETE` sets `archivedAt`; the property no longer appears in the default list; Staff/Manager `DELETE` → `403 FORBIDDEN_ROLE`.
4. Staff can list/get but create/update → `403 FORBIDDEN_ROLE`.
5. Web `/properties` create invalidates the list query so the new row appears without a full page reload.
6. Permission codes come from the matrix — no hardcoded role strings in the properties module.

## Dependencies

- Module 8 access-001 / access-002 (auth + permission matrix)

## Open questions

- None for this slice; restore/unarchive deferred.
