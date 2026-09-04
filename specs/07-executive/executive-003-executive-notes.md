# Feature: Executive notes

| Field | Value |
|-------|-------|
| Module | Executive Decision Support |
| Owner | Abdulgeni Abdulaziz |
| Status | implemented |
| Spec ID | executive-003 |
| Priority | Should (SRS v1.0 §4.7) |

## Goal

Admin can attach timestamped executive notes/decisions to a flagged entity.

## Out of scope

- Editing or deleting notes
- Manager/Staff access

## Actors & permissions

| Code | Granted to | Can |
|------|------------|-----|
| `executive:read` | admin | List notes |
| `executive:write` | admin | Create notes |

## Data

`ExecutiveNote` (id, linkedEntityType, linkedEntityId, authorId, note, createdAt) — Module 7 owns table.

Valid `linkedEntityType`: shared `LinkedEntityType` union.

## API / UI contract

### API

`GET /api/v1/executive/notes?entityType=&entityId=` → `{ data: ExecutiveNoteDto[] }`

`POST /api/v1/executive/notes` → `{ data: ExecutiveNoteDto }`

Body: `{ linkedEntityType, linkedEntityId, note }`

Empty note → HTTP 400 `VALIDATION_ERROR`. Unknown entity → HTTP 404 `ENTITY_NOT_FOUND`.

### UI

- Notes panel on `/executive` per [design-system.md `DS-EXEC-SUMMARY`](../../00-product/design-system.md#ds-exec-summary)
- Textarea placeholder: “Log a decision on the selected item…”; gold “Save Note” button
- Requires a selected flagged item from executive-002
- Query key: `['executive', 'notes', entityType, entityId]`

## Acceptance criteria

1. POST persists note with author and timestamp.
2. GET returns notes newest-first for the entity.
3. Manager/Staff get HTTP 403 on read and write.

## Dependencies

- executive-002 — flagged items UI
- Module 8 — auth user context
