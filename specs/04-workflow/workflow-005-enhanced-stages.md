# Feature: Enhanced workflow stages

| Field | Value |
|-------|-------|
| Module | Workflow |
| Owner | Kalid Jemal |
| Status | approved |
| Spec ID | workflow-005 |
| Priority | Must |

## Goal

Extend template stage definitions beyond name/assignee to support SLA timing, required advance comments, and assignee type `client` (portal actor for the linked ServiceRequest’s client).

## Out of scope

- Branching / parallel gates
- Auto-escalation — workflow-009 is read-side only

## Actors & permissions

| Actor | Can |
|-------|-----|
| Admin (`workflows:templates:write`) | Edit enhanced stage fields on templates |
| Assignees | Advance with comment when `commentRequired` |

## Data

Stage JSON shape (extends workflow-001):

```json
{
  "key": "client_review",
  "name": "Client Review",
  "assigneeType": "client",
  "assigneeRole": null,
  "assigneeUserId": null,
  "dueInDays": 5,
  "commentRequired": true,
  "escalateToRole": null
}
```

`assigneeType`: `role` \| `user` \| `client`.  
`escalateToRole` reserved for future automation; ignored in v1 except documentation.

Store `stageEnteredAt` on the instance (or last transition timestamp) for SLA math.

## API / UI contract

- Template create/update validates new fields
- Advance endpoint: if `commentRequired` and comment missing → `400 COMMENT_REQUIRED`
- **Design:** template editor on workflow admin UI (workflow-008)

## Acceptance criteria

1. Template with `dueInDays` and `commentRequired` persists and returns on GET.
2. Advance without comment when required → 400.
3. Stage with `assigneeType=client` is advanceable only by the portal user whose `clientId` matches the linked ServiceRequest’s client (or linked Client entity).

## Dependencies

- workflow-001, workflow-003, access-012, workflow-007

## Open questions

- None.
