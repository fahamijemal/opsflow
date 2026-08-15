# Module 07 — Executive Decision Support

**Module Owner:** Abdulgeni Abdulaziz  
**Status:** draft (SRS v1.0 §4.7)  
**API prefix:** `/api/v1/executive`  
**Canonical:** [../00-product/srs.md](../00-product/srs.md)

**Purpose:** A synthesized, executive-facing view that pulls the single most important signal from every other module into one screen — built for the CEO, not for daily operational staff. Depends on Modules 1, 2, 4, and 5 being functional first; built in the final phase.

## Core features (prioritized)

| Priority | Feature |
|---|---|
| Must | Single-page executive summary: top-line numbers from Property, Client, Workflow, and BI modules in one view |
| Must | Flagged items requiring executive attention: a WorkflowInstance is flagged when it has spent more than 5 business days in its current stage ("stalled"); a Property is flagged when its status has been "Under Maintenance" for more than 10 calendar days ("overdue") |
| Should | Ability to add executive notes/decisions directly against a flagged item, logged with timestamp |
| Must | Read access restricted to Admin/Executive role only |

## Data model (key entities)

- `ExecutiveNote` (id, linkedEntityType, linkedEntityId, authorId, note, createdAt)

Primarily reads aggregated data from other modules' tables.

## Required API endpoints (NestJS, REST)

- `GET /executive/summary` — aggregated top-line metrics across all modules
- `GET /executive/flags` — items requiring attention based on thresholds in Core Features
- `POST /executive/notes` — attach an executive note/decision to a flagged item

## Access & permissions

| Role | Access |
|---|---|
| Admin/Executive | Full access — entire module inaccessible to Manager and Staff |

## Acceptance criteria (testable)

- The summary view reflects live data from all four dependent modules on page load, with no manual refresh step beyond that load.
- Flagging logic correctly identifies workflows stalled beyond 5 business days and maintenance overdue beyond 10 calendar days, per the thresholds fixed above.
- Executive notes persist and display with correct author and timestamp.
- A Manager or Staff user attempting to access any `/executive/*` route receives HTTP 403, not a silently empty page.

## Depends on

- Modules 1, 2, 4, 5 (must be functionally complete first)
- Module 8 — Admin/Executive role gate

## Frontend

- Route: `apps/web/app/(dashboard)/executive/`
- Design: [design-system.md §5.8](../00-product/design-system.md#58-module-7--executive) — `DS-EXEC-SUMMARY` (in scope)
- Out of scope: `DS-EXEC-ENTERPRISE` (Global View / initiatives table in Figma)
- Shell/tokens: [ui-001](../00-product/ui-001-dashboard-shell-auth.md)

## Feature backlog (granular specs)

| Spec ID | Feature | Status |
|---------|---------|--------|
| executive-001 | Executive summary KPIs | implemented — [spec](./executive-001-summary-kpis.md) · [plan](./executive-001-summary-kpis-plan.md) · [tasks](./executive-001-summary-kpis-tasks.md) |
| executive-002 | Flagged items (stalled/overdue) | implemented — [spec](./executive-002-flagged-items.md) · [plan](./executive-002-flagged-items-plan.md) · [tasks](./executive-002-flagged-items-tasks.md) |
| executive-003 | Executive notes | implemented — [spec](./executive-003-executive-notes.md) · [plan](./executive-003-executive-notes-plan.md) · [tasks](./executive-003-executive-notes-tasks.md) |

## How to add a feature

1. Copy `../_templates/feature.md` → `./<slug>.md`
2. Approve → plan → tasks → implement → verify
