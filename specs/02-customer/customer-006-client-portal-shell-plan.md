# Plan: Client portal shell

| Field | Value |
|-------|-------|
| Spec | ./customer-006-client-portal-shell.md |
| Status | approved |

## Approach

Add a `(portal)` App Router layout with home, profile, and nav shortcuts to Module 9 routes. Middleware: `role=client` → `/portal` (block staff admin modules); staff hitting `/portal` → staff dashboard. Reuse Module 6 notification bell; profile page wires `['auth','me']` + `['clients','self']` with customer-005 fields.

## Files / areas touched

- `apps/web/src/app/portal/layout.tsx`, `page.tsx`, `profile/page.tsx`
- Middleware / auth redirect after login for `role=client`
- Portal nav shell (no Users / Analytics / Executive / catalog admin write)
- Shared notification bell reuse from collab-003 patterns
- Specs README backlog

## Risks

- Auth middleware order vs NextAuth session — avoid flash of staff shell for clients
- Deep links to Module 9 routes must stay under portal paths for clients

## Cross-module impact

- Depends on access-012/013/014, ui-001, customer-005
- service-002/005 link from portal home/nav

## Test plan

- Activated client login lands on `/portal`
- Portal nav hides staff admin modules
- Profile loads/saves allowed self fields
- Unauthenticated `/portal` → login
