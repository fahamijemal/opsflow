# Feature: Flagged items (stalled/overdue)

| Field | Value |
|-------|-------|
| Module | Executive Decision Support |
| Owner | Abdulgeni Abdulaziz |
| Status | implemented |
| Spec ID | executive-002 |
| Priority | Must (SRS v1.0 §4.7) |

## Goal

Admin can list items requiring executive attention based on fixed thresholds.

## Flagging rules

| Flag | Entity | Condition |
|------|--------|-----------|
| `stalled_workflow` | WorkflowInstance | `status = InProgress` and **> 5 business days** (Mon–Fri UTC) in `currentStage` |
| `overdue_maintenance` | Property | `status = Under Maintenance` and **> 10 calendar days** since status entered |

**Stage entered at:** latest transition with `toStage = currentStage`, else `createdAt`.  
**Maintenance entered at:** `property.updatedAt` when status is Under Maintenance.

## Actors & permissions

| Code | Granted to | Can |
|------|------------|-----|
| `executive:read` | admin | `GET /executive/flags` |

## API / UI contract

### API

`GET /api/v1/executive/flags` → `{ data: ExecutiveFlagDto[] }`

| Field | Type |
|-------|------|
| flagType | `stalled_workflow` \| `overdue_maintenance` |
| linkedEntityType | Property \| WorkflowInstance |
| linkedEntityId | UUID |
| title | string |
| detail | string |
| daysInState | number |
| since | ISO string |

Sorted: overdue maintenance first, then stalled workflows; newest `since` first within type.

### UI

- **Flagged Items** list on `/executive` per [design-system.md `DS-EXEC-SUMMARY`](../../00-product/design-system.md#ds-exec-summary)
- Each row: title, detail subtext, gold/warning `Attention` badge
- Selecting a row enables the notes panel (executive-003)
- Query key: `['executive', 'flags']`

## Acceptance criteria

1. Stalled workflow appears after 6th business day in same stage (seed/mock dates).
2. Property Under Maintenance > 10 days appears as overdue.
3. Manager/Staff get HTTP 403.

## Dependencies

- executive-001 — executive route shell
- Modules 1 & 4
