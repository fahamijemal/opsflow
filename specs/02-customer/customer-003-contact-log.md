# Feature: Client contact log

| Field | Value |
|-------|-------|
| Module | Customer |
| Owner | Hamid Abdureshid |
| Status | implemented |
| Spec ID | customer-003 |
| Priority | Must (SRS v1.0 §4.2) |

## Goal

Record calls, meetings, and emails per client with timestamps and author. Staff can create contact log entries; Admin/Manager can too. Entries display newest-first on the client detail page.

## Out of scope

- Editing/deleting log entries (create-only in this slice)
- Cross-module property/document aggregation — customer-004

## Actors & permissions

| Role | Can |
|------|-----|
| Admin / Manager / Staff | Create contact log (`clients:contact:write`) |
| All with `clients:read` | View logs on `GET /clients/:id` |

| Code | Granted to |
|------|------------|
| `clients:contact:write` | admin, manager, staff |

## Data

### `ContactLog`

| Field | Type | Notes |
|-------|------|-------|
| id | UUID PK | |
| clientId | UUID FK → Client | |
| type | text | `call` \| `meeting` \| `email` |
| notes | text | Required, 1–4000 chars |
| createdBy | UUID FK → User | Author |
| createdAt | timestamptz | |

Indexes: `(clientId, createdAt DESC)`.

## API / UI contract

### `POST /api/v1/clients/:id/contact-log`

- Requires `clients:contact:write`
- Body: `type`, `notes`
- Sets `createdBy` from JWT user
- `201 { data: ContactLogDto }`
- `404 CLIENT_NOT_FOUND`

### `GET /api/v1/clients/:id` (extend)

- Include `contactLogs` newest-first with author display fields: `createdBy`, `createdByName`

### ContactLogDto

```json
{
  "id": "uuid",
  "clientId": "uuid",
  "type": "call",
  "notes": "Follow-up on lease",
  "createdBy": "uuid",
  "createdByName": "Dev Admin",
  "createdAt": "ISO-8601"
}
```

ClientDto gains optional `contactLogs`.

### UI

- `apps/web/src/app/clients/[id]/page.tsx` — client summary, add-log form, reverse-chronological list
- Link from clients table name column

## Acceptance criteria

1. POST creates a log with correct type/notes/author; appears first in GET by id.
2. Multiple entries return newest-first with `createdByName`.
3. Staff can POST; user without `clients:contact:write` → `403`.
4. Invalid type/empty notes → `VALIDATION_ERROR`.
5. Web detail page creates without full page reload.

## Dependencies

- customer-001, Module 8 users
