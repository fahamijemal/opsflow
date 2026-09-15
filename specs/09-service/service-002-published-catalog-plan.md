# Plan: Published service catalog (portal)

| Field | Value |
|-------|-------|
| Spec | ./service-002-published-catalog.md |
| Status | approved |

## Approach

Scope list/get for `role=client` to Published only — ignore/override query tampering; Draft/Retired by ID → 404. Portal `/portal/services` cards with CTA “Request this service” navigating to request create with `serviceId` preset (form owned by service-003).

## Files / areas touched

- `apps/api/src/services/` — client-scoped list/get filters
- `apps/web` — `/portal/services` (`DS-SERVICE-CATALOG` portal mode)
- Shared types if portal list DTO differs
- Unit tests for Published-only + Draft 404

## Risks

- Staff vs client path must not leak Draft via shared GET by id
- CTA target route must exist or stub until service-003 lands

## Cross-module impact

- Depends on service-001, customer-006, access-012

## Test plan

- Client lists only Published
- Client GET Draft id → 404
- CTA includes `serviceId` preset for create flow
