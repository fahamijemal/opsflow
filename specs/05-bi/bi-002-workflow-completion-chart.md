# Feature: Workflow completion-rate chart

| Field | Value |
|-------|-------|
| Module | Business Intelligence |
| Owner | Faysel Nessro |
| Status | implemented |
| Spec ID | bi-002 |
| Priority | Must (SRS v1.0 §4.5) |

## Goal

Admin and Manager can view a daily time-series chart of workflow completion rate over the last 30 or 90 days.

## Out of scope

- CSV export — bi-003
- Custom date range pickers — bi-004
- Staff access to charts (overview KPIs only — bi-001)

## Completion definition

SRS "Completed" maps to workflow instance status **`Approved`** (see Module 4). `Rejected` and `InProgress` are not counted as completed.

Per day **D** in the range:

- **started** — instances with `createdAt` on calendar day D (UTC)
- **completed** — instances with `status = Approved` and `updatedAt` on calendar day D (UTC)
- **rate** — `completed ÷ started` when `started > 0`, else `0`

Range summary uses the same rule aggregated across all days in the window.

## Actors & permissions

| Code | Granted to | Can |
|------|------------|-----|
| `analytics:reports` | admin, manager | `GET /analytics/workflows/completion-rate` |

Staff retain `analytics:read` for overview only.

## API / UI contract

### API

`GET /api/v1/analytics/workflows/completion-rate?days=30|90` (default `30`)

→ `{ data: WorkflowCompletionRateDto }`

| Field | Type |
|-------|------|
| days | 30 \| 90 |
| points | `{ date, started, completed, rate }[]` — one row per day, ascending |
| summary.started | number |
| summary.completed | number |
| summary.rate | number — 0–1 fraction |
| generatedAt | ISO string |

Invalid `days` → HTTP 400 `VALIDATION_ERROR`.

### UI

- Section on `/analytics` per [design-system.md `DS-ANALYTICS`](../../00-product/design-system.md#ds-analytics)
- Recharts line/area chart titled “Workflow Completion Rate”; Y-axis 0–100%
- Toggle 30 / 90 days (top-right with KPI cards); query key `['analytics', 'workflow-completion-rate', days]`
- “Export CSV” button on chart card (bi-003)
- Visible only when user has `analytics:reports`

## Acceptance criteria

1. API returns daily points for the requested window with correct started/completed counts from seed data.
2. Chart renders for admin/manager and updates when toggling 30 vs 90 days.
3. Staff user does not see the chart section; API returns 403 without `analytics:reports`.

## Dependencies

- bi-001 — analytics route shell
- Module 4 — `WorkflowInstance` statuses
