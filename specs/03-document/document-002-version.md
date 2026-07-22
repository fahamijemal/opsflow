# Feature: Version document

| Field | Value |
|-------|-------|
| Module | Document |
| Owner | Fahami Jemal Harun |
| Status | implemented |
| Spec ID | document-002 |
| Priority | Must (SRS v1.0 §4.3 — version history) |

## Goal

An Admin or Manager can upload a new file for an existing document. The previous file remains as a `DocumentVersion` row; both versions are listed on the document detail view.

## Out of scope

- Creating a new document (`POST /documents`) — document-001 (already implemented)
- Validating that `linkedEntityId` exists on Property / Client / WorkflowInstance — document-003
- Showing the document on a property/client/workflow detail page — document-003
- Changing `title`, `category`, or linked-entity fields when versioning
- `GET /documents/:id/download` permission-checked download — document-004
- Title/metadata search — document-005
- PDF/image preview — Could, later
- Deleting a document or a version
- Replacing the foundation `/files` blob store

## Actors & permissions

Same as document-001 — matrix roles Admin / Manager / Staff:

| Role | Can |
|------|-----|
| Admin | Upload a new version, list, get (including version history) |
| Manager | Same write as Admin for this feature (assignment scoping is document-003) |
| Staff | List and get only — no version upload |

| Code | Granted to |
|------|------------|
| `documents:read` | admin, manager, staff |
| `documents:write` | admin, manager |

Unauthorized write → HTTP 403 with `FORBIDDEN_ROLE`.

## Data

No new tables. Reuse `Document` and `DocumentVersion` from document-001.

On a successful version upload:

2. A new `DocumentVersion` is inserted with `versionNumber = Document.version + 1`. Existing version rows are not updated or deleted.
3. `Document.version` and `Document.fileObjectId` are set to the new version (current blob). `Document.uploadedBy` stays the original creator.
4. The previous `FileObject` remains referenced by the previous `DocumentVersion` row.

`fileUrl` remains a DTO field: `GET /api/v1/files/:fileObjectId/content` until document-004.

### Migration notes

- None. Unique `(documentId, versionNumber)` already exists.

## API / UI contract

Base path `/api/v1`. Auth required. Envelope per [api-conventions.md](../00-product/api-conventions.md).

### `POST /api/v1/documents/:id/versions`

- Requires `documents:write`
- `multipart/form-data`:
- Unknown document id → `404 DOCUMENT_NOT_FOUND`
- Success `201` `{ "data": DocumentDto }` including `versions` (newest first)
- Errors:
  - `400 VALIDATION_ERROR` — missing file, empty file, oversize
  - `401`
  - `403 FORBIDDEN_ROLE`
  - `404 DOCUMENT_NOT_FOUND` — unknown id

### Existing endpoints (unchanged)

- `GET /api/v1/documents/:id` already returns `versions` newest first (document-001). After a version upload it must list every version, including the previous one.
- `GET /api/v1/documents` list `version` field is the current version number.

### UI

- List `/documents`: title links to `/documents/:id`
- Detail `apps/web/src/app/documents/[id]/page.tsx`:
  - Title, category, current version
  - Version history list: version number, uploaded time (newest first)
  - Distinct loading, error (`DOCUMENT_NOT_FOUND`), and empty-history-impossible (always at least version 1)
  - “Upload new version” form (file only) visible when `documents:write`
  - After success, invalidate `['documents']` and `['documents', documentId]` so the list and history update without a full page reload
- TanStack Query key: `['documents', documentId]`
- Do not add a download control (document-004)

### Shared types

Add `API_PATHS.documentVersions(id)` → `/api/v1/documents/:id/versions`. DTO shapes are unchanged.

## Acceptance criteria

1. `POST /api/v1/documents/:id/versions` as Admin with a file returns `201` with `version === previous + 1` and a new `DocumentVersion` row.
2. The previous `DocumentVersion` row still exists with the same `fileObjectId` and `versionNumber`; `GET /api/v1/documents/:id` returns both, newest first.
3. A user with only `documents:read` (Staff) who POSTs a version receives HTTP 403 with `FORBIDDEN_ROLE`.
4. Unknown id returns `404 DOCUMENT_NOT_FOUND`.
5. Missing / empty / oversize file returns `400 VALIDATION_ERROR`.
6. The `/documents/:id` page shows both versions after upload without a full page reload; the list page current version updates after query invalidation.
7. Blob storage goes through existing FilesModule; no prior `FileObject` is deleted.

## Dependencies

- document-001
- [specs/03-document/README.md](./README.md)

## Open questions

- None. Title/category edits and assignment-scoped Manager writes wait for later specs.
