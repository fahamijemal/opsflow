# Feature: SLA breach visibility

| Field | Value |
|-------|-------|
| Module | Workflow |
| Owner | Kalid Jemal |
| Status | approved |
| Spec ID | workflow-009 |
| Priority | Must |

## Goal

Compute and surface `slaState` for the current stage (`onTrack` \| `dueSoon` \| `breached`) on workflow/request detail and staff queue. Read-side only — no auto-escalation, auto-reassign, or manager-chain automation.

## Out of scope

- Automated escalation / reassignment
- Changing assignees when breached

## Computation

Given stage `dueInDays` and `stageEnteredAt` (UTC):

- `dueAt = stageEnteredAt + dueInDays days`
- If now > dueAt → `breached`
- Else if now > dueAt - 25% of due window (or dueAt - 1 day if dueInDays ≥ 4) → `dueSoon`
- Else → `onTrack`
- If `dueInDays` null → `onTrack`

## API / UI contract

- Included on instance GET and service-request GET
- Filterable on service-007 queue
- When state transitions to dueSoon/breached, emit notification event (collab-005) — detection may be on read or periodic job; **v1: compute on read + emit when advance/reassign/list if newly breached** (document simplest: compute on GET and enqueue notify if crossing threshold since lastNotification — keep minimal: notify on list/detail fetch debounce later; **Must: at least notify on stage enter with dueInDays and when advance checks prior stage**. Prefer: background optional; **Must for v1: expose state; Should: notify on breach detection during GET if not yet notified** — simplify acceptance to **expose state**; notification trigger specified in collab-005 as Must when detection runs.

## Acceptance criteria

1. Request with overdue current stage returns `slaState=breached`.
2. Staff queue filter `slaState=breached` returns that request.
3. No automatic reassignment occurs when breached.

## Dependencies

- workflow-005, service-007, collab-005 (notify)

## Open questions

- None.
