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

## UI

- List: `/workflows` — **Design:** [design-system.md `DS-WF-LIST`](../00-product/design-system.md#56-module-4--workflow)
  - Columns: Reference, Template, Linked Entity, Current Stage, Status, Updated
  - Row click → `/workflows/[id]`
  - Primary action: “Start workflow” (template + linked entity pickers)
- Detail: `/workflows/[id]` — **Design:** [design-system.md `DS-WF-DETAIL`](../00-product/design-system.md#ds-wf-detail)
  - Breadcrumb, title, reference · created date
  - `StageStepper` from template stages; highlight `currentStage`
  - Two-column: **Audit Trail** (transitions) | **Comments** (Module 6)
  - Advance / Reject actions owned by workflow-003 (hidden if viewer is not current assignee)
