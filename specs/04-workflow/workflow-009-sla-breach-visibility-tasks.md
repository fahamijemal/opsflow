# Tasks: SLA breach visibility

| Field | Value |
|-------|-------|
| Spec | ./workflow-009-sla-breach-visibility.md |
| Plan | ./workflow-009-sla-breach-visibility-plan.md |

## Tasks

- [x] 1. Shared `SlaState` type + `computeSlaState` util (depends: workflow-005)
- [x] 2. Include slaState on instance GET and service-request GET (depends: 1)
- [x] 3. Support slaState filter for staff queue (depends: 2; service-007)
- [x] 4. Unit tests for thresholds + no reassignment (depends: 2)
- [x] 5. Hook collab-005 notify when detection runs (Should; depends: 2; collab-005)
- [x] 6. Verify acceptance criteria (depends: 3, 4)

## Notes

Implement only listed tasks. Spec changes require re-approval. No auto-escalation.
