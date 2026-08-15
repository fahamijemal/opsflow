# Plan: Executive notes

| Field | Value |
|-------|-------|
| Spec | ./executive-003-executive-notes.md |
| Status | approved |

## Approach

Prisma migration for `ExecutiveNote`. Service list/create with entity validation. Note UI on flagged rows.

## Test plan

| AC | Check |
|----|--------|
| 1 | Unit test create |
| 2 | Unit test list order |
| 3 | `executive:write` on POST, `executive:read` on GET |
