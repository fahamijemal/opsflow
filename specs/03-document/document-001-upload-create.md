# Feature: Upload + create document

| Field | Value |
|-------|-------|
| Module | Document |
| Owner | Fahami Jemal Harun |
| Status | implemented |
| Spec ID | document-001 |
| Priority | Must (SRS v1.0 §4.3.1) |

## Goal

An Admin or Manager can upload a file with title and category and get a `Document` record (plus version 1) that appears in a filterable list without a full page reload.

## Out of scope

- New version of an existing document (`POST /documents/:id/versions`) — document-002
- Validating that `linkedEntityId` exists on Property / Client / WorkflowInstance — document-003
- Showing the document on a property/client/workflow detail page — document-003
- `GET /documents/:id/download` permission-checked download — document-004
- Title/metadata search (partial, case-insensitive) — document-005
- PDF/image preview — Could, later
- Replacing the foundation `/files` UI; Document consumes `FileObject`, it does not reimplement blob storage
- Dashboard shell / sidebar (coordinator-owned); this feature adds a `/documents` page that will plug into the shell later

## Actors & permissions

Permissions come from `packages/config/permission-matrix.json` (access-002).

| Role | Can |
|------|-----|
| Admin | Create, list, get |
| Manager | Create, list, get (assignment scoping is document-003) |
| Staff | List and get only — no upload |

| Code | Granted to |
|------|------------|
| `documents:read` | admin, manager, staff |
| `documents:write` | admin, manager |

Unauthorized write → HTTP 403 with `FORBIDDEN_ROLE`.

## Data

Owning module: Document. See [domain-model.md](../00-product/domain-model.md) and [data-model.md](../00-product/data-model.md).

### `Document`

| Field | Type | Notes |
|-------|------|-------|
| id | UUID PK | |
| title | text | Required, trimmed, 1–200 chars |
| category | text | Required, trimmed, 1–64 chars; free text (no enum in SRS) |
| fileObjectId | UUID | FK → `file_objects.id`; current blob for this document |
| version | int | Current version number; `1` on create |
| linkedEntityType | text NULL | Optional in this feature; if present must be `"Property" \| "Client" \| "WorkflowInstance"` |
| linkedEntityId | UUID NULL | Optional; required if `linkedEntityType` is set; not existence-checked here |
| uploadedBy | UUID | FK → `users.id` (creator of the document record) |
| createdAt / updatedAt | timestamptz | |

`fileUrl` in the SRS is a DTO field, not a stored path: `GET /api/v1/files/:fileObjectId/content` until document-004 introduces `/documents/:id/download`. Never expose `storageKey`.

### `DocumentVersion`

Created with the document (version 1). Later versions are document-002.

| Field | Type | Notes |
|-------|------|-------|
| id | UUID PK | |
| documentId | UUID | FK → Document |
| fileObjectId | UUID | FK → `file_objects.id` |
| versionNumber | int | `1` on create |
| uploadedBy | UUID | FK → `users.id` |
| createdAt | timestamptz | |

Indexes:

- `(createdAt DESC)` on Document
- `(category)` on Document
- `(linkedEntityType, linkedEntityId)` on Document
- Unique `(documentId, versionNumber)` on DocumentVersion

### Migration notes

- Add `Document` and `DocumentVersion` under a commented Document section in `schema.prisma`
- Permissions live in the matrix (access-002), not seed role_permissions
- Reuse existing `file_objects` + FilesModule; do not add a second blob store
- `linkedEntityType` / `linkedEntityId` columns exist now so document-003 does not require a breaking migration; they stay nullable until that spec requires them

## API / UI contract

Base path `/api/v1`. Auth required. Envelope per [api-conventions.md](../00-product/api-conventions.md).

### `POST /api/v1/documents`

- Requires `documents:write`
- `multipart/form-data`:
  - `title` — required string
  - `category` — required string
  - `linkedEntityType` — optional
  - `linkedEntityId` — optional UUID
- Creates `FileObject` via FilesModule, then `Document` + `DocumentVersion` (version 1) in one transaction
- Success `201` `{ "data": DocumentDto }`
- Errors:
  - `400 VALIDATION_ERROR` — missing file/title/category, oversize, empty file, invalid UUID, type without id or id without type, `linkedEntityType` not in the shared union
  - `401`
  - `403 FORBIDDEN_ROLE`

### `GET /api/v1/documents`

- Requires `documents:read`
- Query: `page`, `pageSize`, optional `category` (exact match), optional `linkedEntityType` + `linkedEntityId` together
- Order: `createdAt` DESC
- Response: `{ "data": DocumentDto[], "meta" }`

### `GET /api/v1/documents/:id`

- Requires `documents:read`
- Unknown id → `404 DOCUMENT_NOT_FOUND`
- Response includes `versions` (newest first)

### DocumentDto

```json
{
  "id": "uuid",
  "title": "Lease — Meskel Tower",
  "category": "Legal",
  "fileUrl": "/api/v1/documents/<id>/download",
  "fileObjectId": "uuid",
  "version": 1,
  "linkedEntityType": null,
  "linkedEntityId": null,
  "uploadedBy": "uuid",
  "uploadedByName": "Dev Admin",
  "createdAt": "ISO-8601",
  "updatedAt": "ISO-8601",
  "versions": [
    {
      "id": "uuid",
      "fileObjectId": "uuid",
      "fileUrl": "/api/v1/documents/<id>/download?versionNumber=1",
      "versionNumber": 1,
      "uploadedBy": "uuid",
      "uploadedByName": "Dev Admin",
      "sizeBytes": 1024,
      "contentType": "application/pdf",
      "originalFilename": "lease.pdf",
      "createdAt": "ISO-8601"
    }
  ]
}
```

List responses omit `versions` (detail only). `uploadedByName` is resolved from the uploader’s `displayName` (same pattern as contact-log / comments). Suggested UI categories: Legal, Property, Finance, Compliance, Client (`DOCUMENT_CATEGORIES`); API still accepts free-text category.

### UI

- Route: `/documents`
- **Design:** [design-system.md `DS-DOC-LIST`](../../00-product/design-system.md#ds-doc-list)
- PageHeader: “Documents”, gold “Upload document”
- TanStack Table columns: Title, Category, Linked To, Uploaded By, Version, Date
- Search + category filter; no full page reload
- Upload form (title, category, file, optional link) visible only when `documents:write`
- TanStack Query keys: `['documents', { page, pageSize, category, q }]`, `['documents', documentId]`

### Shared types

Add `LinkedEntityType` union once in `packages/shared` (until `packages/types` exists):

```ts
export type LinkedEntityType = 'Property' | 'Client' | 'Document' | 'WorkflowInstance';
```

## Acceptance criteria

1. Migration creates `Document` and `DocumentVersion`; matrix grants `documents:read` to admin/manager/staff and `documents:write` to admin/manager.
2. An authenticated user with `documents:write` can `POST /api/v1/documents` with title, category, and file and receive `201` with `version === 1` and a matching `DocumentVersion` row.
3. A user with only `documents:read` (Staff) who POSTs receives HTTP 403 with error code `FORBIDDEN_ROLE`.
4. The new document appears in `GET /api/v1/documents` and on the `/documents` table without a full page reload.
5. List filter by `category` returns only matching rows; no full page reload.
6. `GET /api/v1/documents/:id` returns the document plus version history containing the initial version.
7. Invalid `linkedEntityType` (not in the shared union) on create returns `400 VALIDATION_ERROR`; omitted link fields succeed with nulls.
8. Upload oversize / missing file / missing title returns `400 VALIDATION_ERROR`.
9. Blob storage goes through existing FilesModule; Document tables store `fileObjectId`, not a second copy of bytes.

## Dependencies

- [specs/03-document/README.md](./README.md)
- [architecture.md §3.3](../00-product/architecture.md#polymorphic-association-convention) (union type only)

## Open questions

- None for this feature. Assignment-scoped Manager uploads wait for Module 8 + document-003. Secure download path waits for document-004.
