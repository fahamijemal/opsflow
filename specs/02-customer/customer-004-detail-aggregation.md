# Feature: Client detail + cross-module aggregation

| Field | Value |
|-------|-------|
| Module | Customer |
| Owner | Hamid Abdureshid |
| Status | implemented |
| Spec ID | customer-004 |
| Priority | Should (SRS v1.0 §4.2) |

## Goal

Client detail aggregates contact logs, linked properties (via occupancy), and linked documents.

## Out of scope

- Creating occupancy from client page (do that on property detail)
- ~~Workflow links~~ — superseded by [customer-007](./customer-007-staff-detail-requests.md) (ServiceRequests + workflows on detail)

## Actors & permissions

- `clients:read` for page; `documents:read` for documents section; `properties:read` implied for property names (returned on client payload)

## Data / API

### `GET /api/v1/clients/:id` (extend)

Include `occupancyRecords` (newest startDate first) with:
`propertyId`, `propertyName`, `propertyStatus`, `propertyAddress`, `startDate`, `endDate`, `notes`

Documents via `GET /documents?linkedEntityType=Client&linkedEntityId=:id`.

OccupancyRecordDto may be reused with property fields instead of/in addition to client fields when embedded on ClientDto.

For ClientDto embed use:

```json
"occupancyRecords": [{
  "id": "uuid",
  "propertyId": "uuid",
  "propertyName": "HQ",
  "propertyStatus": "Occupied",
  "propertyAddress": "1 Main",
  "startDate": "2026-08-01",
  "endDate": null,
  "notes": null
}]
```

## UI

- Route: `/clients/[id]`
- **Design:** [design-system.md `DS-CLIENT-DETAIL`](../../00-product/design-system.md#ds-client-detail)
- “← Back to Clients”; header with Edit Profile, status badge, Archive
- Tabs: **Contact Log** (default), **Activity Stream**
- Sections: **Linked Properties**, **Linked Documents**, **Notes** (`CommentBox`)
- Property name → `/properties/:id`; document → `/documents/:id`

## Acceptance criteria

1. Client with occupancy shows linked property names and dates.
2. Documents linked to the client appear on the detail page.
3. Contact log remains newest-first with author (customer-003).

## Dependencies

- customer-003, property-004, document-001/003
