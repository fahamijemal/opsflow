# Plan: ServiceRequest detail

| Field | Value |
|-------|-------|
| Spec | ./service-004-request-detail.md |
| Status | approved |

## Approach

Enrich `GET /service-requests/:id` with service/client summaries, `progressPercent`, `currentStage`/`nextStage`, `slaState`, `workflowInstanceId`. Staff + portal detail pages (`DS-REQUEST-DETAIL`) embed stepper, docs via `GET /documents?linkedEntityType=ServiceRequest`, and comment entry (service-006). Prefer sync `Completed` when workflow reaches final stage; staff may PATCH `Cancelled`/`Completed` per policy.

## Files / areas touched

- `apps/api/src/service-requests/` — detail DTO assembly from workflow-007/009
- `packages/shared` — detail response types
- `apps/web` — `/service-requests/[id]`, `/portal/service-requests/[id]`
- Document polymorphic link already in union — verify Module 3 query
- Unit tests for ownership + progress fields

## Risks

- slaState/progress depend on workflow-009/007 readiness — stub fields carefully if phased
- Force-complete vs workflow-final sync — document prefer workflow-complete then status sync

## Cross-module impact

- workflow-007/008/009; documents; service-006 comments panel

## Test plan

- Detail shows progress % and stages when workflow linked
- slaState present per workflow-009
- Client cannot open another client’s request
