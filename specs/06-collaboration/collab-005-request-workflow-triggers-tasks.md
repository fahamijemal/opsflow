# Tasks: Request & workflow notification triggers

| Field | Value |
|-------|-------|
| Spec | ./collab-005-request-workflow-triggers.md |
| Plan | ./collab-005-request-workflow-triggers-plan.md |

## Tasks

- [x] 1. Extend Notification type union + shared deep-link helpers (depends: collab-003)
- [x] 2. Notify on workflow stage change for SR-linked instances (depends: 1; workflow-003)
- [x] 3. Notify on RequestComment create (staff→client / client→assigned) (depends: 1; service-006)
- [x] 4. Notify on SLA dueSoon/breached detection hooks (depends: 1; workflow-009)
- [x] 5. Unit tests for AC 1–4 (no email) (depends: 2–4)
- [x] 6. Verify acceptance criteria (depends: 5)

## Notes

Implement only listed tasks. Spec changes require re-approval. In-app only.
