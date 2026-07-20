# Feature: Maintenance requests + status sync

| Field | Value |
|-------|-------|
| Module | Property |
| Owner | Abdulgeni Abdulaziz |
| Status | implemented |
| Spec ID | property-003 |
| Priority | Must (SRS v1.0 §4.1) |

## Goal

Create and update maintenance requests on a property. While any request is Open or In Progress, the property status is `Under Maintenance` (prior status saved). Resolving the last open request restores the prior property status.

## Out of scope

- Occupancy history — property-004
- Full detail aggregation (documents/clients) — property-005 (this feature adds a minimal `/properties/[id]` maintenance UI)
- Auto-assigning users by workload

## Actors & permissions

| Role | Can |
|------|-----|
| Admin / Manager | Create maintenance; update maintenance status/fields (`properties:write` for PATCH) |
| Staff | Create maintenance only (`properties:maintenance:write`); cannot PATCH |

| Code | Granted to |
|------|------------|
| `properties:maintenance:write` | admin, manager, staff |
| `properties:write` | admin, manager (existing — used for `PATCH /maintenance/:id`) |
| `properties:read` | admin, manager, staff (existing — get property with requests) |

## Data

### `MaintenanceRequest`

| Field | Type | Notes |
|-------|------|-------|
| id | UUID PK | |
| propertyId | UUID FK → Property | |
| description | text | Required, 1–2000 chars |
| status | text | `Open` \| `In Progress` \| `Resolved`; default `Open` |
| priority | text | `Low` \| `Medium` \| `High`; default `Medium` |
| assignedTo | UUID NULL FK → User | Optional |
| createdAt | timestamptz | |
| resolvedAt | timestamptz NULL | Set when status becomes `Resolved`; cleared if reopened |

### `Property` addition

| Field | Type | Notes |
|-------|------|-------|
| statusBeforeMaintenance | text NULL | Prior status when entering `Under Maintenance`; cleared on restore |

Indexes: `(propertyId)`, `(status)`, `(createdAt DESC)` on MaintenanceRequest.

### Status sync rules

Open statuses = `Open` or `In Progress`.

1. On create (if open) or PATCH that leaves an open request: if `Property.status !== Under Maintenance`, store current status in `statusBeforeMaintenance` and set status to `Under Maintenance`.
2. On PATCH to `Resolved` (or create as Resolved): if **no** open requests remain for that property, restore `Property.status` from `statusBeforeMaintenance` (fallback `Available` if null) and clear `statusBeforeMaintenance`.
3. Do not overwrite `statusBeforeMaintenance` while already `Under Maintenance`.
4. Manual `PATCH /properties/:id` that changes status while open maintenance exists is allowed but the next maintenance sync may set status back to `Under Maintenance` when an open request is created/updated — document as known; no lock in this feature.

## API / UI contract

### `POST /api/v1/properties/:id/maintenance`

- Requires `properties:maintenance:write`
- Body: `description`, optional `status`, `priority`, `assignedTo`
- `201 { "data": MaintenanceRequestDto }` (include parent `property` snapshot: id, status, statusBeforeMaintenance)
- `404 PROPERTY_NOT_FOUND`; archived property → `400 VALIDATION_ERROR`

### `PATCH /api/v1/maintenance/:id`

- Requires `properties:write`
- Body: optional `description`, `status`, `priority`, `assignedTo`
- Applies status sync
- `200 { "data": MaintenanceRequestDto }`
- `404 MAINTENANCE_NOT_FOUND`

### `GET /api/v1/properties/:id` (extend)

- Include `maintenanceRequests` array (newest first) on PropertyDto for this feature

### DTOs

```json
{
  "id": "uuid",
  "propertyId": "uuid",
  "description": "HVAC repair",
  "status": "Open",
  "priority": "High",
  "assignedTo": null,
  "createdAt": "ISO-8601",
  "resolvedAt": null,
  "property": {
    "id": "uuid",
    "status": "Under Maintenance",
    "statusBeforeMaintenance": "Available"
  }
}
```

PropertyDto gains `statusBeforeMaintenance` and optional `maintenanceRequests`.

### UI

- Route: `apps/web/src/app/properties/[id]/page.tsx`
- Show property summary, list of maintenance requests, create form (if `properties:maintenance:write`), status/priority update controls (if `properties:write`)
- Link from properties table Name column
- Invalidate `['properties']` and `['properties', id]` on mutate

## Acceptance criteria

1. Creating an Open maintenance request sets property status to `Under Maintenance` and stores prior status.
2. Resolving the last open request restores prior property status and clears `statusBeforeMaintenance`.
3. Resolving one of several open requests leaves property `Under Maintenance`.
4. Staff can POST maintenance; Staff PATCH maintenance → `403 FORBIDDEN_ROLE`.
5. `GET /properties/:id` returns maintenanceRequests; archived property rejects new maintenance.
6. Web detail page creates/updates without full page reload.

## Dependencies

- property-001, property-002, Module 8 matrix

## Open questions

- None — SRS phrase "Marking a MaintenanceRequest as Under Maintenance" interpreted as open maintenance driving property status.
