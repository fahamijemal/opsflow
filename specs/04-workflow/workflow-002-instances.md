# Feature: Start / view workflow instance

| Field | Value |
|-------|-------|
| Module | Workflow |
| Owner | Kalid Jemal |
| Status | implemented |
| Spec ID | workflow-002 |
| Priority | Must |

## Goal

Start a run from a template linked to Property, Client, or Document; view current stage + history.

## API

- `POST /api/v1/workflows/instances` — `workflows:instances:write`
- `GET /api/v1/workflows/instances` — `workflows:read`
- `GET /api/v1/workflows/instances/:id` — `workflows:read` (includes transitions)

Body create: `{ templateId, linkedEntityType, linkedEntityId }`

Status starts `InProgress`; `currentStage` = first stage key. Notifies first-stage assignees (via Module 6).
