# Feature: Client CRUD

| Field | Value |
|-------|-------|
| Module | Customer |
| Owner | Hamid Abdureshid |
| Status | implemented |
| Spec ID | customer-001 |
| Priority | Must (SRS v1.0 §4.2) |

## Goal

Admin and Manager can create, update, list, and view client profiles (individual or organization) with status Lead / Active / Inactive / Archived. Staff can list and view only. A newly created client can be found by partial name or email match in the same session.

## Out of scope

- Rich TanStack sort/column UX — customer-002 (basic paginated list + `q` search is in scope)
- Contact log — customer-003
- Detail aggregation of properties/documents — customer-004
- Dashboard shell; route is `/clients`

## Actors & permissions

| Role | Can |
|------|-----|
| Admin / Manager | Create, list, get, update |
| Staff | List and get only |

| Code | Granted to |
|------|------------|
| `clients:read` | admin, manager, staff |
| `clients:write` | admin, manager |

Unauthorized write → `403 FORBIDDEN_ROLE`.

## Data

### `Client`

| Field | Type | Notes |
|-------|------|-------|
| id | UUID PK | |
| name | text | Required, 1–200 chars |
| type | text | `individual` \| `organization` |
| email | text | Required, trimmed, basic email shape, unique case-insensitive |
| phone | text NULL | Optional, max 40 chars |
| status | text | `Lead` \| `Active` \| `Inactive` \| `Archived`; default `Lead` |
| createdAt / updatedAt | timestamptz | |

Indexes: `(createdAt DESC)`, `(status)`, `(name)`, unique index on `lower(email)` via Prisma `@@unique([email])` with normalized lowercase storage.

## API / UI contract

Base `/api/v1`. Auth required.

### `GET /api/v1/clients`

- `clients:read`
- Query: `page`, `pageSize`, optional `q` (case-insensitive partial match on name **or** email)
- Newest first
- `{ data, meta }`

### `GET /api/v1/clients/:id`

- `clients:read`
- `404 CLIENT_NOT_FOUND`

### `POST /api/v1/clients`

- `clients:write`
- Body: `name`, `type`, `email`, optional `phone`, optional `status` (default `Lead`)
- `201 { data: ClientDto }`
- `409 EMAIL_TAKEN` on unique conflict; `400 VALIDATION_ERROR`

### `PATCH /api/v1/clients/:id`

- `clients:write`
- Body: any subset of `name`, `type`, `email`, `phone`, `status`
- `200 { data }`; `404` / `409` / `400` as above

### ClientDto

```json
{
  "id": "uuid",
  "name": "Acme Corp",
  "type": "organization",
  "email": "ops@acme.example",
  "phone": null,
  "status": "Lead",
  "createdAt": "ISO-8601",
  "updatedAt": "ISO-8601"
}
```

### UI

- `apps/web/src/app/clients/page.tsx` — create/edit form (write), list + `q` search, TanStack table
- Home link when `clients:read`
- Query keys: `['clients', { page, pageSize, q }]`

## Acceptance criteria

1. Admin/Manager can create a client; it appears in list with status `Lead` (or provided status).
2. `q` finds clients by partial name or email (case-insensitive) without full page reload.
3. PATCH updates fields; invalid type/status → `VALIDATION_ERROR`; duplicate email → `EMAIL_TAKEN`.
4. Staff create/update → `403 FORBIDDEN_ROLE`; Staff can list/get.
5. Permissions from matrix only — no hardcoded roles in clients module.

## Dependencies

- Module 8 access-001 / access-002

## Open questions

- None.
