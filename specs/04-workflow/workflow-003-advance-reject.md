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

## UI

- **Design:** [design-system.md `DS-WF-DETAIL`](../00-product/design-system.md#ds-wf-detail)
- Header actions (current-stage assignee only):
  - **Reject** — outline danger; opens dialog: target prior stage (`toStageKey`) + optional comment → `POST .../reject`
  - **Advance Stage** — dark primary, gold label; optional comment confirm → `POST .../advance`
- After success: invalidate instance query; StageStepper + Audit Trail update without full page reload
- Non-assignee: actions hidden (not merely disabled); API still returns 403 if called
- Terminal `Approved` / rejected-complete: hide Advance/Reject
