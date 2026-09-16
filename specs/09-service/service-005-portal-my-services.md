# Feature: Portal My Services

| Field | Value |
|-------|-------|
| Module | Service |
| Owner | TBD — coordinator assign |
| Status | approved |
| Spec ID | service-005 |
| Priority | Must |

## Goal

Portal page listing the logged-in client’s ServiceRequests with status, progress, current stage, next stage, and slaState — the “My Services” experience.

## Out of scope

- Staff queue — service-007

## Actors & permissions

| Actor | Can |
|-------|-----|
| Client | List own requests only |

## API / UI contract

- Uses `GET /service-requests` (client-scoped)
- **Design:** `DS-MY-SERVICES`
- Route: `/portal/my-services`
- Row click → `/portal/service-requests/[id]`
- Empty state: CTA to browse catalog

## Acceptance criteria

1. Only the client’s requests appear.
2. Each row shows title, service name, status, progress %, current stage, slaState.
3. Empty state links to `/portal/services`.

## Dependencies

- service-003, service-004, customer-006

## Open questions

- None.
