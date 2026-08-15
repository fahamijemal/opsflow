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

- Route: `/properties/[id]`
- **Design:** [design-system.md `DS-PROP-DETAIL`](../../00-product/design-system.md#ds-prop-detail)
- Breadcrumb: `Properties / {name}`; header with status badge, Edit + Archive actions
- Sections: **Maintenance Requests** (top 3 + View All), **Recent Activity**, **Linked Clients**, **Linked Documents**, **Notes** (`CommentBox`)
- Linked documents: title, category, version, link to `/documents/:id`
- Occupancy client names link to `/clients/:id`

## Acceptance criteria

1. Documents linked to the property appear on the detail page without full reload when navigating to it.
2. Occupancy client names link to client detail.
3. Users without `documents:read` do not error; document section is omitted.

## Dependencies

- property-003, property-004, document-001/003
