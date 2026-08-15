# Module 04 — Workflow Automation

**Module Owner:** Kalid Jemal  
**Status:** draft (SRS v1.0 §4.4)  
**API prefix:** `/api/v1/workflows`  
**Canonical:** [../00-product/srs.md](../00-product/srs.md)

> **Ownership note:** Section 4.0 lists Workflow as owned by Kalid Abdulkerim Behre; this module header follows the source document attribution (Kalid Jemal).

**Purpose:** Model and automate multi-step institutional approval processes — the engine that moves requests through defined stages with accountability at every step.

## Core features (prioritized)

| Priority | Feature |
|---|---|
| Must | Define workflow templates with ordered stages (e.g. Submitted → Manager Review → Finance Review → Approved/Rejected) |
| Must | Instantiate a workflow run from a template, attached to a Client, Property, or Document |
| Must | Enforce valid state transitions only — a workflow cannot skip stages or move backward without explicit rejection |
| Must | Assign each stage to a specific role or user; only that assignee can advance the stage |
| Must | Full audit trail: every transition logged with actor, timestamp, and optional comment |
| Must | Emit a stage-transition event consumed by Module 6 to trigger an in-app or email notification |

## Data model (key entities)

- `WorkflowTemplate` (id, name, stages [ordered JSON array of stage definitions])
- `WorkflowInstance` (id, templateId, linkedEntityType, linkedEntityId, currentStage, status)
- `WorkflowTransition` (id, workflowInstanceId, fromStage, toStage, actorId, comment, createdAt)

## Required API endpoints (NestJS, REST)

- `GET /workflows/templates` — list available templates
- `POST /workflows/templates` — create new template (admin only)
- `POST /workflows/instances` — start a new workflow run
- `GET /workflows/instances/:id` — current state + full transition history
- `POST /workflows/instances/:id/advance` — move to next stage (validates permission + valid transition)
- `POST /workflows/instances/:id/reject` — reject and return to a prior stage

## Access & permissions

| Role | Access |
|---|---|
| Admin | Create/edit templates, view all instances |
| Manager | Advance workflows assigned to their role/stage |
| Staff | View workflows they are involved in, cannot force-advance |

## Acceptance criteria (testable)

- A workflow instance cannot be advanced by a user who is not the assigned actor for the current stage; the API returns HTTP 403.
- Every transition, successful or rejected, is permanently logged and visible in the audit trail.
- Attempting an invalid transition (e.g. skipping a stage) is rejected by the API with HTTP 400 and machine-readable error code `INVALID_TRANSITION`.
- A successful stage advance results in a Notification row (Module 6) for the newly assigned actor within the same request/response cycle.

## Depends on

- Module 8 (User & Access) — permission matrix check on advance
- Module 6 (Collaboration) — notification on stage transition
- Polymorphic links to Property, Client, Document

## Frontend

- Route: `apps/web/app/(dashboard)/workflows/`
- Design: [design-system.md §5.6](../00-product/design-system.md#56-module-4--workflow) — `DS-WF-LIST`, `DS-WF-DETAIL`
- Shell/tokens: [ui-001](../00-product/ui-001-dashboard-shell-auth.md)
- Sequence: [architecture.md — workflow stage transition](../00-product/architecture.md#sequence-diagram--workflow-stage-transition)

## Feature backlog (granular specs)

| Spec ID | Feature | Status |
|---------|---------|--------|
| workflow-001 | Workflow templates | implemented |
| workflow-002 | Start / view instance | implemented |
| workflow-003 | Advance / reject with audit | implemented |
| workflow-004 | Module 6 notification emit | implemented |

## How to add a feature

1. Copy `../_templates/feature.md` → `./<slug>.md`
2. Approve → plan → tasks → implement → verify
