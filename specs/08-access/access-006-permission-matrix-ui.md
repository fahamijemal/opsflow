# Feature: Permission matrix admin UI

| Field | Value |
|-------|-------|
| Module | Access |
| Owner | Kalid Abdulkerim Behre |
| Status | implemented |
| Spec ID | access-006 |
| Priority | Should (SRS v1.0 §4.8) |

## Goal

Show a single read-only screen of which role (Admin, Manager, Staff) can do what across modules, sourced from `packages/config/permission-matrix.json` via the existing roles API.

## Out of scope

- Editing the matrix in the UI (changes remain coordinator-reviewed PRs to the JSON)
- New permission codes or role codes
- Dashboard shell layout beyond this page
- Login activity — access-005

## Actors & permissions

| Actor | Can |
|-------|-----|
| Admin / Manager (`roles:read`) | View the matrix page and `GET /roles` |
| Staff / unassigned | No home link; `GET /roles` → `403 FORBIDDEN_ROLE` |

No new permission code. Matrix remains the JSON file from access-002 — not a database table.

## Data

No schema changes. Reuses `GET /api/v1/roles` (`RoleDto[]` with `code`, `name`, `permissions`).

## API / UI contract

### API

No new endpoints. `GET /api/v1/roles` (access-002) is the contract.

### UI

- Route: `/admin/users` (section below user table)
- **Design:** [design-system.md `DS-USER-LIST`](../../00-product/design-system.md#ds-user-list) — Permission Matrix grid
- Table: one row per **module** (Properties, Documents, Clients, Workflows), columns ADMIN / MANAGER / STAFF
- Cell values: “View only”, “Edit only”, “None” (derived from permission-matrix.json)
- Read-only in v1 — no save/edit control
- TanStack Query key: `['roles']` (same as users page)

## Acceptance criteria

1. Admin and Manager see a grid covering every permission granted to at least one role.
2. Cells match `permission-matrix.json` (e.g. Staff has `documents:read`, not `documents:write`; only Admin has `executive:read`).
3. Staff visiting `/admin` sees a permission error, not an empty matrix.
4. There is no save/edit control that writes the matrix.
5. Home shows a “Permission matrix” link only when `roles:read` is granted.

## Dependencies

- access-002
- [specs/08-access/README.md](./README.md)

## Open questions

- None.
