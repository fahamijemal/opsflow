# Feature: Secure document download

| Field | Value |
|-------|-------|
| Module | Document |
| Owner | Fahami Jemal Harun |
| Status | implemented |
| Spec ID | document-004 |
| Priority | Must (SRS v1.0 §4.3) |

## Goal

Provide `GET /documents/:id/download` so callers with `documents:read` can download the current (or a historical) file through Document permissions — not by guessing a raw `file_objects` id alone.

## Out of scope

- Title/metadata search — document-005
- PDF/image preview — Could
- Changing how FilesModule stores blobs
- Removing `/files/:id/content` (still used for standalone Files UI)

## Actors & permissions

| Code | Can |
|------|-----|
| `documents:read` | Download current or historical version |
| Missing `documents:read` | `403 FORBIDDEN_ROLE` |

## Data

No schema changes.

## API / UI contract

### `GET /api/v1/documents/:id/download`

- Requires `documents:read`
- Optional query `versionNumber` (positive int). Omit → current `Document.version` / `fileObjectId`
- If `versionNumber` is set, resolve `DocumentVersion` for that document; unknown version → `404 DOCUMENT_NOT_FOUND`
- Unknown document id → `404 DOCUMENT_NOT_FOUND`
- Response: stream file bytes with `Content-Type`, `Content-Disposition: attachment`, `Content-Length` from the underlying `FileObject`
- Do not expose `storageKey`

### DTO `fileUrl`

- Document current: `/api/v1/documents/:id/download`
- Version rows: `/api/v1/documents/:id/download?versionNumber=N`

### UI

- Detail and list: Download control / link using `fileUrl` (authorized fetch with bearer token, or open via blob URL)
- Version history: each row has a download action for that `versionNumber`

### Shared types

`API_PATHS.documentDownload(id)` → `/api/v1/documents/:id/download`

## Acceptance criteria

1. Admin/Staff with `documents:read` can `GET /documents/:id/download` and receive the current file bytes.
2. Caller without `documents:read` receives `403 FORBIDDEN_ROLE`.
3. Unknown id → `404 DOCUMENT_NOT_FOUND`.
4. `?versionNumber=` for a prior version returns that version’s bytes; invalid version → `404`.
5. DTO `fileUrl` points at the document download path (not only `/files/.../content`).
6. Detail UI offers download for current and historical versions without a full page reload.

## Dependencies

- document-001, document-002
- [specs/03-document/README.md](./README.md)

## Open questions

- None.
