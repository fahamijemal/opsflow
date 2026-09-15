# Tasks: ServiceRequest comment thread

| Field | Value |
|-------|-------|
| Spec | ./service-006-request-comments.md |
| Plan | ./service-006-request-comments-plan.md |

## Tasks

- [x] 1. Prisma `RequestComment` + migration/index (depends: service-003)
- [x] 2. Shared types / paths / permissions (depends: 1)
- [x] 3. Nest GET/POST comments + ownership checks (depends: 2)
- [x] 4. Emit collab-005 notification on create (depends: 3; collab-005)
- [x] 5. Detail UI thread panel (staff + portal) (depends: 3)
- [x] 6. Unit tests + verify AC (depends: 4, 5)

## Notes

Implement only listed tasks. Spec changes require re-approval. No private notes; no WS for v1.
