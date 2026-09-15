# Plan: SLA breach visibility

| Field | Value |
|-------|-------|
| Spec | ./workflow-009-sla-breach-visibility.md |
| Status | approved |

## Approach

Pure read-side helper: from `dueInDays` + `stageEnteredAt`, compute `slaState` (`onTrack`|`dueSoon`|`breached`) per spec thresholds; null `dueInDays` → `onTrack`. Expose on instance GET and service-request GET; support service-007 filter. No auto-reassign/escalation. v1 Must: expose state; notify hooks deferred to collab-005 when detection runs.

## Files / areas touched

- `apps/api` — shared `computeSlaState` util used by workflows + service-requests
- `packages/shared` — `SlaState` type
- Queue filter integration (service-007)
- Unit tests for breached/dueSoon/onTrack boundaries

## Risks

- Clock/timezone: compute in UTC consistently
- Avoid writing assignee changes on breach

## Cross-module impact

- workflow-005 fields; service-007 filter; collab-005 optional notify

## Test plan

- Overdue stage → `slaState=breached` on request GET
- Queue `slaState=breached` returns that request
- Breach does not reassign
