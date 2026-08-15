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

## UI

- No dedicated Figma frame; follow [design-system.md](../00-product/design-system.md) shell + form patterns
- Entry: from `DS-WF-LIST` admin action “New template” / “Manage templates” (admin + `workflows:templates:write` only)
- Form: template name; ordered stage list (key, display name, assignee type role|user, role or user picker); reorder stages; save
- Stage keys unique within template; preview of StageStepper using stage names before save

## Acceptance

1. Template requires ≥2 stages with unique keys.
2. Non-admin cannot create templates (403).
3. Admin can create a template from the UI and see it available when starting an instance.
