# Feature: Stage-transition → Notification

| Field | Value |
|-------|-------|
| Module | Workflow |
| Owner | Kalid Jemal |
| Status | implemented |
| Spec ID | workflow-004 |
| Priority | Must |

## Goal

On start and on advance to a non-terminal stage, create Notification rows for newly assigned actors in the same request.

Depends on collab-003 `NotificationsService.createForUsers`.

## UI

- No dedicated workflow screen; surfaces via Module 6 notification UI
- Shell: notification bell in top bar (see collab-003) — unread badge when assignment notifications exist
- Clicking a `workflow_stage_assignment` notification navigates to `/workflows/[linkedEntityId]`
- Assignee who just received the stage sees Advance/Reject on `DS-WF-DETAIL` per workflow-003
