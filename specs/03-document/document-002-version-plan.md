# Plan: Version document

| Field | Value |
|-------|-------|
| Spec | ./document-002-version.md |
| Status | implemented |

## Approach

Add `POST /documents/:id/versions` on the existing Documents Nest module. Look up the document, upload a new `FileObject` through FilesService, then in one transaction insert `DocumentVersion` at `version + 1` and update `Document.version` / `fileObjectId`. Do not delete prior version rows or blobs. Web detail page lists versions and uploads a new file; list titles link to that page.

## Files / areas touched

- `packages/shared` — `API_PATHS.documentVersions`
- `apps/api/src/documents/documents.controller.ts` — POST `:id/versions`
- `apps/api/src/documents/documents.service.ts` — `addVersion`
- `apps/api/src/documents/documents.service.spec.ts`
- `apps/web/src/app/documents/page.tsx` / `documents-table.tsx` — link to detail
- `apps/web/src/app/documents/[id]/page.tsx` — history + version upload
- `specs/03-document/README.md` — backlog status

No Prisma migration.

## Risks

- Concurrent version uploads can collide on unique `(documentId, versionNumber)` — increment inside a transaction; intern load does not require retry
- Uploading the blob before a 404 would orphan a `FileObject` — find the document first, then upload
- Easy to “help” by adding download links — do not; that is document-004

## Cross-module impact

- Consumes Foundation Files; does not change Files API
- Property/Client pages unchanged (document-003)

## Test plan

| AC | Check |
|----|--------|
| 1 | Service: addVersion after create → version 2, two version rows |
| 2 | GET by id returns versions [2, 1]; version 1 `fileObjectId` unchanged |
| 3 | Live/guard: staff POST versions → 403 `FORBIDDEN_ROLE` (same `documents:write` as create) |
| 4 | addVersion unknown id → `DOCUMENT_NOT_FOUND` |
| 5 | Missing / empty / oversize file → `VALIDATION_ERROR` |
| 6 | Detail page render test: two versions listed; table title links to `/documents/:id` |
| 7 | Prior version row still points at the original `fileObjectId` |
