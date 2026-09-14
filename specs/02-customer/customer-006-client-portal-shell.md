# Feature: Client portal shell

| Field | Value |
|-------|-------|
| Module | Customer |
| Owner | Hamid Abdureshid |
| Status | approved |
| Spec ID | customer-006 |
| Priority | Must |

## Goal

Provide a scoped portal shell for `role=client` users: home (My Services entry), profile, and notification bell — separate from the staff dashboard nav.

## Out of scope

- Staff dashboard changes beyond redirecting clients away from `/dashboard` admin modules
- Building ServiceRequest list UI internals — service-005

## Actors & permissions

| Actor | Can |
|-------|-----|
| Client | Access `/portal/**` only (plus auth routes) |
| Staff | Unchanged staff shell; optional link to view client as CRM |

## Data

None new.

## API / UI contract

### UI

- Routes under `apps/web/app/portal/`:
  - `/portal` — home: welcome + shortcuts to My Services, browse services, profile
  - `/portal/profile` — edit own Client/User contact fields (`clients:self:write`, access-004 / customer-005)
  - My Services and catalog routes owned by Module 9 but linked from portal nav
- **Design:** `DS-PORTAL-HOME`, `DS-PORTAL-PROFILE`
- Notification bell reuses Module 6 shell component
- Middleware: `role=client` hitting staff-only routes → redirect `/portal`; staff hitting `/portal` → allow or redirect to staff home (staff may use portal only if also client — v1 staff redirected to dashboard)

### TanStack Query

- `['auth', 'me']`, `['clients', 'self']`

## Acceptance criteria

1. Activated client after login lands on `/portal` (or is redirected there).
2. Portal nav does not expose Users, Analytics, Executive, or service catalog admin write screens.
3. Profile page loads and saves allowed self fields.
4. Unauthenticated `/portal` → login.

## Dependencies

- access-012, access-013, access-014, ui-001 patterns, customer-005

## Open questions

- None.
