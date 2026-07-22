# Feature: Advance / reject with audit

| Field | Value |
|-------|-------|
| Module | Workflow |
| Owner | Kalid Jemal |
| Status | implemented |
| Spec ID | workflow-003 |
| Priority | Must |

## Goal

Advance only forward one stage; reject returns to a prior stage. Only current-stage assignee may act. Every transition logged.

## API

- `POST /instances/:id/advance` body `{ comment? }`
- `POST /instances/:id/reject` body `{ toStageKey, comment? }`

## Errors

- Non-assignee → 403
- Skip / bad reject target / terminal instance → 400 `INVALID_TRANSITION`

## Advance terminal

Advancing from the last stage sets status `Approved`.
