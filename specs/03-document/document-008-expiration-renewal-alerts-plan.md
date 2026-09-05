# Plan: Document Expiration & Renewal Alerts

| Field | Value |
|-------|-------|
| Spec | ./document-008-expiration-renewal-alerts.md |
| Status | approved |

## Approach

1. Extend `Document` type definition with optional `expiresAt` and `alertDaysBefore` properties.
2. Calculate document expiration status (Active, Expiring Soon, Expired) based on `expiresAt` and `alertDaysBefore`.
3. Add expiration indicator badges and filter controls to document tables and detail screens.

## Files / areas touched

- `apps/web/src/app/(dashboard)/documents/page.tsx`
- `apps/web/src/app/(dashboard)/documents/documents-table.tsx`

## Risks

- Boundary issues with date parsing / timezone handling across client and server.

## Cross-module impact

- Prepares data contracts for Executive (Module 7) compliance dashboards.

## Test plan

- Test documents with past dates render as "Expired" (Red badge).
- Test documents within `alertDaysBefore` render as "Expiring Soon" (Amber badge).
- Test documents with far future dates render as "Active" (Green badge).
