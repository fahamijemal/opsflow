# Feature: Service catalog CRUD

| Field | Value |
|-------|-------|
| Module | Service |
| Owner | TBD — coordinator assign |
| Status | approved |
| Spec ID | service-001 |
| Priority | Must |

## Goal

Staff create and maintain the firm’s service catalog (what the company offers), including optional default delivery workflow template.

## Out of scope

- Portal browse — service-002
- Subscriptions (not used)

## Actors & permissions

| Actor | Can |
|-------|-----|
| Admin / Manager (`services:write` — add to matrix for admin/manager) | Create, update, list all statuses |
| Staff | List/read |
| Client | Not this API for Draft/Retired; use service-002 |

Matrix bump: add `services:write` to admin and manager (and keep `services:read` for staff/client as applicable).

## Data

See [data-model.md](../00-product/data-model.md) `Service`.

### Migration notes

- Create `Service` table
- Seed Published examples: Website Development, Mobile App Development, Custom Software Development, Cloud & DevOps, AI Solutions, Cybersecurity, IT Consulting

## API / UI contract

- `GET /api/v1/services` — staff: all; query `status`, `q`
- `POST /api/v1/services` — body: name, description, category, status, optional defaultWorkflowTemplateId, estimatedDurationDays
- `GET /api/v1/services/:id`
- `PATCH /api/v1/services/:id`

### UI

- Staff `/services` — `DS-SERVICE-CATALOG` (admin manage mode)

## Acceptance criteria

1. Admin can create a Draft service and publish it.
2. Invalid category/status → `400 VALIDATION_ERROR`.
3. Non-manager/admin write → 403.
4. Seed includes at least the seven example offerings.

## Dependencies

- Module 8 matrix; optional WorkflowTemplate for default FK

## Open questions

- None.
