# Tasks: Staff service request queue

| Field | Value |
|-------|-------|
| Spec | ./service-007-staff-request-queue.md |
| Plan | ./service-007-staff-request-queue-plan.md |

## Tasks

- [x] 1. API filters: assignedTo=me, status, slaState + default sort (depends: service-003; workflow-009)
- [x] 2. Client calling staff-only params → 403 (depends: 1)
- [x] 3. Unit tests for AC 1–3 (depends: 1, 2)
- [x] 4. Web staff queue UI + filters (`DS-REQUEST-QUEUE`) (depends: 1)
- [x] 5. Verify acceptance criteria (depends: 3, 4)

## Notes

Implement only listed tasks. Spec changes require re-approval.
