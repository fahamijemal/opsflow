# Plan: Flagged items

| Field | Value |
|-------|-------|
| Spec | ./executive-002-flagged-items.md |
| Status | approved |

## Approach

Implement business-day and calendar-day helpers in `ExecutiveService.getFlags`. Load InProgress workflows with transitions; load Under Maintenance properties.

## Test plan

| AC | Check |
|----|--------|
| 1 | Unit test 6+ business days in stage |
| 2 | Unit test 11+ calendar days maintenance |
| 3 | Permission guard on route |
