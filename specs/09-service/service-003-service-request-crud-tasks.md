# Tasks: ServiceRequest CRUD + auto workflow start

| Field | Value |
|-------|-------|
| Spec | ./service-003-service-request-crud.md |
| Plan | ./service-003-service-request-crud-plan.md |

## Tasks

- [x] 1. Prisma `ServiceRequest` + migration/indexes; matrix permissions (depends: service-001)
- [x] 2. Shared DTOs / API_PATHS / `ServiceRequest` in linkedEntityType (depends: 1)
- [x] 3. Nest create/list/get/patch + ownership + staff-on-behalf (depends: 2)
- [x] 4. Auto-start WorkflowInstance when default template set; status rules (depends: 3; workflow-007)
- [x] 5. Emit notify hook for assignees (depends: 4; collab-005)
- [x] 6. Unit tests for AC 1–3 (depends: 4)
- [x] 7. Verify acceptance criteria (depends: 5, 6)

## Notes

Implement only listed tasks. Spec changes require re-approval. Detail UI is service-004.
