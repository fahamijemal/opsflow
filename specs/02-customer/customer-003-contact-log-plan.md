# Plan: Client contact log

| Field | Value |
|-------|-------|
| Spec | ./customer-003-contact-log.md |
| Status | implemented |

## Approach

Add ContactLog + User/Client relations. Nest create endpoint; extend getById. Matrix permission for all roles. Detail page UI.

## Files

- prisma + migration
- permission-matrix
- packages/shared
- clients service/controller/tests
- web clients/[id]
- README backlog

## Test plan

Unit create + getById order; smoke staff create.
