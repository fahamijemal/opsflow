# Tasks: Workflow reassign & cancel

| Field | Value |
|-------|-------|
| Spec | ./workflow-006-reassign-cancel.md |
| Plan | ./workflow-006-reassign-cancel-plan.md |

## Tasks

- [x] 1. Shared paths/DTOs; instance status Cancelled support (depends: —)
- [x] 2. POST reassign + audit; advance uses new assignee (depends: 1; workflow-003)
- [x] 3. POST cancel + audit; sync ServiceRequest Cancelled (depends: 1; service-003)
- [x] 4. RBAC: admin/manager cancel; unauthorized → 403 (depends: 2, 3)
- [x] 5. Unit tests + verify AC (depends: 4)

## Notes

Implement only listed tasks. Spec changes require re-approval.
