# Tasks: ServiceRequest workflow binding

| Field | Value |
|-------|-------|
| Spec | ./workflow-007-request-binding.md |
| Plan | ./workflow-007-request-binding-plan.md |

## Tasks

- [x] 1. Add `ServiceRequest` to linkedEntityType union + validators (depends: —)
- [x] 2. Instance create/get supports ServiceRequest link + progressPercent (depends: 1)
- [x] 3. Client advance only for assigneeType=client on own request (depends: 2; workflow-005)
- [x] 4. Export start helper for service-003 auto-start / staff manual start (depends: 2)
- [x] 5. Unit tests + verify AC (depends: 3, 4)

## Notes

Implement only listed tasks. Spec changes require re-approval.
