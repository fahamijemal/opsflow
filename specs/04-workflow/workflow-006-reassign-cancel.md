# Feature: Workflow reassign & cancel

| Field | Value |
|-------|-------|
| Module | Workflow |
| Owner | Kalid Jemal |
| Status | approved |
| Spec ID | workflow-006 |
| Priority | Must |

## Goal

Allow authorized staff to reassign the current stage actor and to cancel a running workflow instance; sync linked ServiceRequest status when applicable.

## Out of scope

- Client-initiated cancel after InDelivery without staff (Could: client cancel only while Submitted)

## Actors & permissions

| Actor | Can |
|-------|-----|
| Admin / Manager | Reassign, cancel |
| Staff | Reassign if permitted by matrix (`workflows:instances:write` + policy); cancel if manager/admin preferred — **v1: admin/manager cancel; assignee advance only** |
| Client | No cancel of InDelivery in v1 |

## Data

- Instance `status` includes `Cancelled` (in addition to existing active/completed)
- Transition audit row for reassign and cancel

## API / UI contract

- `POST /api/v1/workflows/instances/:id/reassign` — body `{ assigneeUserId }` or role override for current stage
- `POST /api/v1/workflows/instances/:id/cancel` — optional comment
- On cancel with `linkedEntityType=ServiceRequest` → set request `status=Cancelled`

## Acceptance criteria

1. Cancel sets instance status Cancelled and writes audit transition.
2. Reassign changes who may advance current stage.
3. Unauthorized cancel → 403.

## Dependencies

- workflow-003, service-003

## Open questions

- None.
