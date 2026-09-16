# Plan: Delivery UI + Software Delivery seed

| Field | Value |
|-------|-------|
| Spec | ./workflow-008-delivery-ui.md |
| Status | approved |

## Approach

Seed **Software Delivery** template (≥10 stages including client confirmation/review) and wire as default for Custom Software Development when present. Enhance StageStepper on `DS-WF-DETAIL` and embed on request detail/portal: current/completed/upcoming, due date, slaState, comment-required advance form. Template admin editor accepts workflow-005 stage fields.

## Files / areas touched

- Prisma/seed — Software Delivery template + service default FK
- `apps/web` — StageStepper, advance form, template editor fields
- Shared stage display helpers
- Manual/visual AC checklist + seed assertion test

## Risks

- Seed order vs service-001 — idempotent upsert by template name
- Portal stepper must not expose staff-only admin controls

## Cross-module impact

- workflow-005/007; service-001 seed default template

## Test plan

- Seed template ≥10 stages with client confirmation + review
- Stepper shows due/slaState/progress states
- Advance form blocks when comment required
