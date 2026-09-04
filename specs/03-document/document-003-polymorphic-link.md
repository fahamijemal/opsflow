# Feature: Polymorphic link to entity

| Field | Value |
|-------|-------|
| Module | Document |
| Owner | Fahami Jemal Harun |
| Status | implemented |
| Spec ID | document-003 |
| Priority | Must (SRS v1.0 §4.3 — link via §3.3) |

## Goal

An Admin or Manager can attach optional `linkedEntityType` + `linkedEntityId` when uploading a document. The list can be filtered by that pair. Other modules read linked documents through `GET /documents?linkedEntityType=&linkedEntityId=` — they do not query Document tables directly.

## Out of scope

- Property / Client / Workflow CRUD, tables, or detail pages — Modules 1, 2, 4 (`property-005` owns “linked documents on property detail”)
- Looking up whether `linkedEntityId` exists on those tables — those models are not in the schema yet; inventing them would cross module ownership
- Changing the link after create (no `PATCH /documents` in the module API)
- Manager assignment scoping (Module 8 + later)
- Version upload, download, search — document-002 / 004 / 005

## Actors & permissions

Same mapping as document-001:

| Code | Can set or filter a link |
|------|--------------------------|
| `documents:write` | Set link on `POST /documents` |
| `documents:read` | See link on list/detail; filter list by link |

Unauthorized write → HTTP 403 `FORBIDDEN_ROLE`.

## Data

No new tables. Columns already exist from document-001.

Valid `linkedEntityType` values on a **Document** row (from [data-model.md](../00-product/data-model.md)):

`Property` | `Client` | `WorkflowInstance`

The shared platform union still includes `Document` for Comment / ExecutiveNote / WorkflowInstance. A Document row must not use `Document` as its own link type.

Both link fields together, or both omitted (null). `linkedEntityId` must be a UUID. Existence of the target row is not checked in this feature.

`GET /documents?linkedEntityType=Property&linkedEntityId=<uuid>` is the published read contract for property-005 / client-004.

## API / UI contract

No new endpoints. Existing `POST /documents` and `GET /documents` already accept the fields (document-001). This feature tightens Document write/filter validation and exposes the fields in the UI.

### Validation (create + list filter)

- Omitted pair → nulls (create) or no link filter (list)
- Type without id, or id without type → `400 VALIDATION_ERROR`
- Type not in `{Property, Client, WorkflowInstance}` → `400 VALIDATION_ERROR`
- Id not a UUID → `400 VALIDATION_ERROR`

### UI

- Upload form: optional type `<select>` and entity picker (Property / Client / WorkflowInstance lists when the caller has the corresponding `:read` permission; UUID fallback otherwise). Both sent only when both are filled.
- List filters: category (existing) plus optional type + entity picker. Query key `['documents', { page, pageSize, category, linkedEntityType, linkedEntityId }]`.
- Table column: linked entity name when known (`Alpha Towers`), else `Property · <id>` or em dash; link to the entity detail route when applicable.
- Detail `/documents/:id`: show linked type/name when present.
- Property / Client detail “Upload” deep-links to `/documents?upload=1&linkedEntityType=…&linkedEntityId=…` (design-system Linked Documents section).
- After upload, invalidate `['documents']` so a filtered property list updates without a full page reload.

## Acceptance criteria

1. `POST /documents` with `linkedEntityType=Property` and a UUID stores both fields and returns them on the DTO.
2. `POST /documents` with `linkedEntityType=Document` (or any value outside Property / Client / WorkflowInstance) returns `400 VALIDATION_ERROR`.
3. Type without id, or id without type, returns `400 VALIDATION_ERROR`; omitting both still succeeds with nulls.
4. `GET /documents?linkedEntityType=Property&linkedEntityId=<uuid>` returns only documents with that pair.
5. `/documents` upload and filter controls send the pair; the new row appears in an applied link filter without a full page reload.
6. `/documents/:id` shows the stored link when present.
7. No Property, Client, or Workflow Prisma models or routes are added.

## Dependencies

- document-001
- [architecture.md §3.3](../00-product/architecture.md#polymorphic-association-convention)
- [data-model.md](../00-product/data-model.md) Document row of the polymorphic table
- property-005 / customer-004 will consume the list filter (not this spec)

## Open questions

- None. Target-row existence checks wait until Modules 1, 2, and 4 own those tables.
