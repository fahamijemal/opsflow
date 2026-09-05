# Module 05 — Business Intelligence

**Module Owner:** Faysel Nessro  
**Status:** draft (SRS v1.0 §4.5)  
**API prefix:** `/api/v1/analytics`  
**Canonical:** [../00-product/srs.md](../00-product/srs.md)

**Purpose:** Aggregate data from all other modules into dashboards and reports that reveal operational trends — turning raw records into decisions.

## Core features (prioritized)

| Priority | Feature |
|---|---|
| Must | Dashboard with key metrics: total properties by status, active clients, open workflows, document counts |
| Must | Time-series chart of workflow completion rate over the last 30/90 days, where completion rate = (WorkflowInstances with status = Completed in range) ÷ (WorkflowInstances started in range) |
| Should | Exportable reports (CSV) for property occupancy and client activity |
| Should | Filterable analytics by date range and category |
| Must | Uses TanStack Table for any tabular report views, paired with a charting library (Recharts recommended) |

## Data model (key entities)

Primarily read-only aggregation. Optional:

- `ReportSnapshot` (id, reportType, generatedBy, dateRange, dataJson, createdAt) — for cached/exported reports

## Required API endpoints (NestJS, REST)

- `GET /analytics/overview` — headline KPI numbers for the dashboard
- `GET /analytics/workflows/completion-rate` — time-series data
- `GET /analytics/properties/occupancy` — aggregated property status breakdown
- `GET /analytics/export/:reportType` — generates and returns a CSV

## Access & permissions

| Role | Access |
|---|---|
| Admin & Manager | Full access to all analytics |
| Staff | Access to summary dashboard only — KPI cards from `GET /analytics/overview`; no time-series charts, exports, or breakdown views |

## Acceptance criteria (testable)

- Dashboard loads all KPI cards within 2 seconds on the staging environment with 100+ seed records per entity.
- Charts correctly reflect live data changes from other modules — a new workflow instance updates the completion-rate chart on next load without a manual data-sync step.
- CSV export produces a correctly formatted file that opens without warnings in Excel and Google Sheets.

## Rules

- Read directly from shared PostgreSQL — no manual data duplication
- No writes into Property/Customer/Document operational tables

## Frontend

- Route: `apps/web/app/(dashboard)/analytics/`
- Design: [design-system.md §5.7](../00-product/design-system.md#57-module-5--bi) — `DS-ANALYTICS`
- Shell/tokens: [ui-001](../00-product/ui-001-dashboard-shell-auth.md)

## Feature backlog (granular specs)

| Spec ID | Feature | Status |
|---------|---------|--------|
| bi-001 | Overview KPI dashboard | implemented — [spec](./bi-001-overview-kpi.md) · [plan](./bi-001-overview-kpi-plan.md) · [tasks](./bi-001-overview-kpi-tasks.md) |
| bi-002 | Workflow completion-rate chart | implemented — [spec](./bi-002-workflow-completion-chart.md) · [plan](./bi-002-workflow-completion-chart-plan.md) · [tasks](./bi-002-workflow-completion-chart-tasks.md) |
| bi-003 | CSV export | implemented — [spec](./bi-003-csv-export.md) · [plan](./bi-003-csv-export-plan.md) · [tasks](./bi-003-csv-export-tasks.md) |
| bi-004 | Date range filters | implemented — [spec](./bi-004-date-range-filters.md) · [plan](./bi-004-date-range-filters-plan.md) · [tasks](./bi-004-date-range-filters-tasks.md) |
| bi-005 | ReportSnapshot persistence | implemented — [spec](./bi-005-report-snapshot.md) · [plan](./bi-005-report-snapshot-plan.md) · [tasks](./bi-005-report-snapshot-tasks.md) |

## How to add a feature

1. Copy `../_templates/feature.md` → `./<slug>.md`
2. Approve → plan → tasks → implement → verify
