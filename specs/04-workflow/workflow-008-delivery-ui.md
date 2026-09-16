# Feature: Delivery UI + Software Delivery seed template

| Field | Value |
|-------|-------|
| Module | Workflow |
| Owner | Kalid Jemal |
| Status | approved |
| Spec ID | workflow-008 |
| Priority | Must |

## Goal

Richer StageStepper UI (due dates, required comments, slaState) on workflow and request detail, plus a seeded **Software Delivery** template matching the firm’s default delivery path.

## Out of scope

- Branching UI

## Seed template stages (ordered)

1. Client Request — assigneeType `client` or staff intake  
2. Requirements Review — manager  
3. Technical Analysis — staff  
4. Estimate / Proposal — manager *(checkpoint only; no estimate artifact)*  
5. Manager Approval — manager  
6. Client Confirmation — client  
7. Project Setup — staff  
8. Development — staff  
9. Client Review — client  
10. Changes / Approval — manager  
11. Deployment — staff  
12. Completed — system/final  

Wire as default for “Custom Software Development” seed service when possible.

## UI

- Enhance `DS-WF-DETAIL` and embed stepper on `DS-REQUEST-DETAIL` / portal
- Template admin editor supports enhanced stage fields (workflow-005)

## Acceptance criteria

1. Seed template exists with ≥10 stages including client confirmation and client review.
2. Stepper shows current, completed, upcoming, due date, slaState.
3. Advance form enforces comment when required.

## Dependencies

- workflow-005, workflow-007, service-001 seed

## Open questions

- None.
