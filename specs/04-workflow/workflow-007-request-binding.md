# Feature: ServiceRequest workflow binding

| Field | Value |
|-------|-------|
| Module | Workflow |
| Owner | Kalid Jemal |
| Status | approved |
| Spec ID | workflow-007 |
| Priority | Must |

## Goal

Make ServiceRequest the primary polymorphic target for delivery workflows; define progress percent; support client stage participation; allow staff to start workflow when not auto-started.

## Out of scope

- Template visual designer

## Actors & permissions

| Actor | Can |
|-------|-----|
| System / Module 9 | Create instance on request submit |
| Staff | `POST /workflows/instances` with ServiceRequest link |
| Client | Advance only when current stage `assigneeType=client` for own request |

## Data

- Extend `linkedEntityType` to include `ServiceRequest` (and `Service` optional)
- Template flag `allowClientStart` (boolean, default false) — clients do not create arbitrary instances; they create ServiceRequests instead. Flag reserved if needed for other flows.
- Progress: `progressPercent = floor((currentStageIndex / totalStages) * 100)` (final stage complete → 100)

## API / UI contract

- Instance create body may use `linkedEntityType: "ServiceRequest"`
- GET instance includes `progressPercent`, stage list, `slaState` (workflow-009)

## Acceptance criteria

1. Instance linked to ServiceRequest appears on request detail.
2. Progress percent updates on advance.
3. Client cannot advance a manager-assigned stage (403).

## Dependencies

- workflow-002, workflow-005, service-003, architecture polymorphic union

## Open questions

- None.
