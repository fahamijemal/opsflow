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
