# Feature: Property detail + cross-module links

| Field | Value |
|-------|-------|
| Module | Property |
| Owner | Abdulgeni Abdulaziz |
| Status | implemented |
| Spec ID | property-005 |
| Priority | Should (SRS v1.0 §4.1) |

## Goal

Property detail shows maintenance, occupancy (linked clients), and documents linked via `linkedEntityType=Property`.

## Out of scope

- Uploading documents from the property page (use Documents module; link at upload time)
- Workflow instances (Module 4)

## Actors & permissions

- View: `properties:read` (+ `documents:read` to see document list; hide section if lacking)
- Existing write permissions unchanged

## Data / API

No new tables. Uses:
- `GET /properties/:id` (maintenance + occupancy already)
- `GET /documents?linkedEntityType=Property&linkedEntityId=:id` (Module 3 contract)

## UI

- `/properties/[id]`: section **Linked documents** with title, category, version, link to `/documents/:id`
- Occupancy section already lists linked clients (link client name to `/clients/:id`)

## Acceptance criteria

1. Documents linked to the property appear on the detail page without full reload when navigating to it.
2. Occupancy client names link to client detail.
3. Users without `documents:read` do not error; document section is omitted.

## Dependencies

- property-003, property-004, document-001/003
