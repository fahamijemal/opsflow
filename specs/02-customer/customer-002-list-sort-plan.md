# Plan: Client list sort

| Field | Value |
|-------|-------|
| Spec | ./customer-002-list-sort.md |
| Status | implemented |

## Approach

Extend `ClientsService.list` with status/sort/order (mirror properties). Wire table headers.

## Files

- clients.service/controller + tests
- clients page + table
- module README

## Test plan

Unit: sort + status filter validation; smoke optional.
