# Plan: Request & workflow notification triggers

| Field | Value |
|-------|-------|
| Spec | ./collab-005-request-workflow-triggers.md |
| Status | approved |

## Approach

Extend collab-003 Notification types: `workflow_stage_change` / assignment, `service_request_comment`, `sla_due_soon`, `sla_breached`. Create one in-app row per event with deep-link to portal or staff request detail. Recipients per spec (next assignee + client on stage change; comment parties; SLA → assigned staff, client only if client-owned stage). No email.

## Files / areas touched

- `apps/api` — NotificationsService helpers; wire from workflow advance, RequestComment create, sla detection
- Prisma/`Notification.type` enum or string union update
- `packages/shared` — notification type literals + deep-link helpers
- Bell already lists notifications — ensure new types render
- Unit tests for each trigger recipient rule

## Risks

- Manager fan-out when no assignee — prefer assigned-only; managers only if null
- Avoid duplicate notifications on repeated GET for SLA — minimal v1: emit from mutation paths first

## Cross-module impact

- workflow-003/009; service-006; access-012 portal deep-links

## Test plan

- Stage advance notifies next assignee (+ client when SR-linked)
- Staff comment notifies client; client comment notifies assigned staff
- No email sent
