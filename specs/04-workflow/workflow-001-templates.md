# Feature: Workflow templates

| Field | Value |
|-------|-------|
| Module | Workflow |
| Owner | Kalid Jemal |
| Status | implemented |
| Spec ID | workflow-001 |
| Priority | Must (SRS §4.4) |

## Goal

Admins define named templates with an ordered list of stages; each stage is assigned to a role or user.

## Stage shape (JSON)

```json
{
  "key": "manager_review",
  "name": "Manager Review",
  "assigneeType": "role",
  "assigneeRole": "manager",
  "assigneeUserId": null
}
```

`assigneeType` is `role` | `user`. Role stages use `assigneeRole` (`admin`|`manager`|`staff`). User stages use `assigneeUserId` (UUID).

## API

- `GET /api/v1/workflows/templates` — `workflows:read`
- `POST /api/v1/workflows/templates` — `workflows:templates:write` (admin)

## Acceptance

1. Template requires ≥2 stages with unique keys.
2. Non-admin cannot create templates (403).
