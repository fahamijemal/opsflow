# Feature: Client role & permissions

| Field | Value |
|-------|-------|
| Module | Access |
| Owner | Kalid Abdulkerim Behre |
| Status | implemented |
| Spec ID | access-012 |
| Priority | Must |

## Goal

Add RBAC role `client` for external customer portal users with narrow, self-scoped permissions. Staff roles (admin / manager / staff) remain unchanged.

## Out of scope

- Self-register flow — access-013
- `User.clientId` schema enforcement details — access-014
- ServiceRequest / workflow business rules beyond permission codes

## Actors & permissions

| Actor | Can |
|-------|-----|
| Client | Only permissions listed under role `client` below; data scoped to own `clientId` |
| Admin / Manager / Staff | Existing matrix unchanged |

### Intended matrix addition (`packages/config/permission-matrix.json`)

Bump `version` (e.g. `1.1.0`). Add role `client`:

```json
"client": [
  "clients:self:read",
  "clients:self:write",
  "services:read",
  "service-requests:read",
  "service-requests:write",
  "service-requests:comment",
  "workflows:read",
  "workflows:instances:write",
  "documents:read",
  "documents:write",
  "notifications:read",
  "properties:read"
]
```

**Scoping rules (enforced in owning modules, not hardcoded role names outside Access):**

- `clients:self:*` — only the Client row matching `User.clientId`
- `service-requests:*` — only rows where `serviceRequest.clientId === user.clientId`
- `workflows:instances:write` — advance/reject only when current stage assignee is `client` for that request’s client
- `documents:*` — only when linked to own Client or own ServiceRequest
- `properties:read` — only properties linked via own OccupancyRecord (if any); otherwise empty list / 403 on unrelated ids
- No: `users:*`, `workflows:templates:write`, `analytics:*`, `executive:*`, `services:write`, admin queue filters beyond own data

## Data

No new tables. Role string `client` allowed on `User.role`. See [domain-model.md](../00-product/domain-model.md).

## API / UI contract

- JWT / session payload includes `role` and `clientId` (null for staff).
- Guards continue to use `@RequirePermissions`; modules add ownership checks for `*:self` and request-scoped codes.

### UI

- Staff shell hides admin-only nav for clients; portal shell used instead (customer-006).

## Acceptance criteria

1. Matrix file documents role `client` with the codes above; version field bumped.
2. A user with `role=client` calling `GET /clients` (all clients) receives 403; `GET /clients/:ownId` succeeds with `clients:self:read`.
3. Staff admin/manager/staff permission sets are unchanged from matrix v1.0.0 aside from additive shared codes if already present.
4. No module hardcodes `if (role === 'client')` for authorization beyond reading matrix + ownership helpers owned by Access conventions.

## Dependencies

- access-001, access-002
- access-014 for `clientId` on session

## Open questions

- None.
