# Feature: Published service catalog (portal)

| Field | Value |
|-------|-------|
| Module | Service |
| Owner | TBD — coordinator assign |
| Status | approved |
| Spec ID | service-002 |
| Priority | Must |

## Goal

Portal clients browse Published services and open a request form for a chosen offering.

## Out of scope

- Creating requests — service-003
- Draft/Retired visibility to clients

## Actors & permissions

| Actor | Can |
|-------|-----|
| Client (`services:read`) | List/get Published only |
| Staff | May use same read filtered or full via service-001 |

## API / UI contract

- `GET /api/v1/services?status=Published` — clients forced to Published regardless of query tampering
- `GET /api/v1/services/:id` — 404 if Draft/Retired for client

### UI

- `/portal/services` — cards/list; CTA “Request this service” → request form
- **Design:** `DS-SERVICE-CATALOG` (portal mode)

## Acceptance criteria

1. Client sees only Published services.
2. Client cannot read Draft by ID (404).
3. CTA navigates to request create with `serviceId` preset.

## Dependencies

- service-001, customer-006, access-012

## Open questions

- None.
