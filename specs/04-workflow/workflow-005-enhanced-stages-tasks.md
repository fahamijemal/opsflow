# Tasks: Enhanced workflow stages

| Field | Value |
|-------|-------|
| Spec | ./workflow-005-enhanced-stages.md |
| Plan | ./workflow-005-enhanced-stages-plan.md |

## Tasks

- [x] 1. Extend stage schema types + template create/update validation (depends: —)
- [x] 2. Persist `stageEnteredAt` on instance enter/advance (depends: 1)
- [x] 3. Advance enforces `commentRequired` → COMMENT_REQUIRED (depends: 1)
- [x] 4. assigneeType=client advance authorization via linked client (depends: 2; workflow-007; access-012)
- [x] 5. Unit tests for AC 1–3 (depends: 3, 4)
- [x] 6. Verify acceptance criteria (depends: 5)

## Notes

Implement only listed tasks. Spec changes require re-approval. Template editor UI in workflow-008.
