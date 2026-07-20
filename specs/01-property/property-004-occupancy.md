# Feature: Occupancy history

| Field | Value |
|-------|-------|
| Module | Property |
| Owner | Abdulgeni Abdulaziz |
| Status | implemented |
| Spec ID | property-004 |
| Priority | Should (SRS v1.0 §4.1) |

## Goal

Record who occupied a property and when (`clientId`, start/end dates, notes). Active occupancy (no `endDate`) sets property status to `Occupied` unless the property is `Under Maintenance`. Ending the last active occupancy restores `Available` when not under maintenance.

## Out of scope

- Full document/client aggregation UI polish — property-005 / customer-004
- Auto-creating Client records
- Billing / lease amounts

## Actors & permissions

| Role | Can |
|------|-----|
| Admin / Manager | Create and end/update occupancy (`properties:write`) |
| Staff | View occupancy on property detail (`properties:read`) |

No new permission codes.

## Data

### `OccupancyRecord`

| Field | Type | Notes |
|-------|------|-------|
| id | UUID PK | |
| propertyId | UUID FK → Property | |
| clientId | UUID FK → Client | Must exist |
| startDate | date | Required |
| endDate | date NULL | Null = currently occupying |
| notes | text NULL | Optional, max 2000 |
| createdAt | timestamptz | |

Indexes: `(propertyId, startDate DESC)`, `(clientId)`.

Active occupancy = `endDate IS NULL`.

### Status sync

1. On create with `endDate` null: if property status is not `Under Maintenance`, set status to `Occupied`.
2. On PATCH that sets `endDate` (or create with endDate already set): if no remaining active occupancies for the property, status is `Occupied`, and there are no open maintenance requests (`Open` / `In Progress`), set status to `Available`.
3. Never clear `Under Maintenance` via occupancy alone (maintenance sync owns that).

## API / UI contract

### `POST /api/v1/properties/:id/occupancy`

- `properties:write`
- Body: `clientId`, `startDate` (ISO date), optional `endDate`, optional `notes`
- `201 { data: OccupancyRecordDto }`
- `404 PROPERTY_NOT_FOUND` / `CLIENT_NOT_FOUND`; archived property → `VALIDATION_ERROR`

### `PATCH /api/v1/occupancy/:id`

- `properties:write`
- Body: optional `endDate`, `notes`, `startDate`, `clientId`
- Applies status sync
- `200 { data }`; `404 OCCUPANCY_NOT_FOUND`

### `GET /api/v1/properties/:id` (extend)

- Include `occupancyRecords` newest `startDate` first, with `clientName` / `clientEmail`

### OccupancyRecordDto

```json
{
  "id": "uuid",
  "propertyId": "uuid",
  "clientId": "uuid",
  "clientName": "Acme Holdings",
  "clientEmail": "contact@acme.example",
  "startDate": "2026-08-01",
  "endDate": null,
  "notes": "HQ lease",
  "createdAt": "ISO-8601",
  "property": { "id": "uuid", "status": "Occupied" }
}
```

PropertyDto gains optional `occupancyRecords`.

### UI

- Extend `/properties/[id]`: occupancy list + form (client select from `GET /clients`, dates, notes)
- End-occupancy control sets `endDate` to today when `properties:write`

## Acceptance criteria

1. Creating an active occupancy with a valid client sets property to `Occupied` (when not Under Maintenance).
2. Ending the last active occupancy restores `Available` when not under maintenance.
3. Invalid/missing client → `404 CLIENT_NOT_FOUND` or `VALIDATION_ERROR`; Staff cannot POST/PATCH.
4. `GET /properties/:id` lists occupancy history with client names, newest start first.
5. Web detail page creates/ends without full page reload.

## Dependencies

- property-001–003, customer-001
