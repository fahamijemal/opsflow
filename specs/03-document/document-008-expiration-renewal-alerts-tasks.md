# Tasks: Document Expiration & Renewal Alerts

| Field | Value |
|-------|-------|
| Spec | ./document-008-expiration-renewal-alerts.md |
| Plan | ./document-008-expiration-renewal-alerts-plan.md |

## Tasks

- [ ] 1. Extend document data definitions with `expiresAt` and `alertDaysBefore` (depends: —)
- [ ] 2. Implement expiration status evaluation utility (`getExpirationStatus`) (depends: 1)
- [ ] 3. Display status badges (Active, Expiring Soon, Expired) in document table UI (depends: 2)
- [ ] 4. Add Expiration Filter to document overview UI (depends: 3)
- [ ] 5. Verify acceptance criteria in spec (depends: 4)

## Notes

Implement only listed tasks. Spec changes require re-approval.
