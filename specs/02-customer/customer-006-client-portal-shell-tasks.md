# Tasks: Client portal shell

| Field | Value |
|-------|-------|
| Spec | ./customer-006-client-portal-shell.md |
| Plan | ./customer-006-client-portal-shell-plan.md |

## Tasks

- [x] 1. `portal` route segment + layout + home (`DS-PORTAL-HOME`) + nav shell (depends: —)
- [x] 2. Middleware: client ↔ staff route redirects; unauthenticated → login (depends: 1)
- [x] 3. Post-login landing for `role=client` → `/portal` (depends: 2)
- [x] 4. `/portal/profile` with self client/user fields + Query keys (depends: 1; customer-005)
- [x] 5. Wire notification bell into portal shell (depends: 1)
- [x] 6. Verify acceptance criteria (depends: 2–5)

## Notes

Implement only listed tasks. Spec changes require re-approval. My Services UI remains service-005.
