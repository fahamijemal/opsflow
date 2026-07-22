# Plan: Upload + create document

| Field | Value |
|-------|-------|
| Spec | ./document-001-upload-create.md |
| Status | implemented |

## Approach

Add Prisma `Document` + `DocumentVersion`. Nest `DocumentsModule` creates a `FileObject` through the existing Files service, then writes both rows in one transaction. Shared `LinkedEntityType` lives in `packages/shared`. Web `/documents` page uses TanStack Query + Table; upload invalidates the list query.

Do not add `/documents/:id/download` or version-upload endpoints.

## Files / areas touched

- `apps/api/prisma/schema.prisma` + migration `*_add_documents`
- `apps/api/prisma/seed.ts` — `documents:read` / `documents:write`
- `packages/shared` — `LinkedEntityType`, `DocumentDto`, permission codes, `API_PATHS.documents*`
- `apps/api/src/documents/` — module, controller, service, DTOs
- `apps/api/src/app.module.ts` — register DocumentsModule
- `apps/web/src/app/documents/page.tsx`
- `apps/web/src/app/page.tsx` — home link
- `specs/03-document/README.md` — backlog status

## Risks

- FilesModule may not expose an injectable create method for other modules — add an internal service method rather than HTTP-calling `/files`
- Multipart + JSON fields: parse `title` / `category` from form fields, not a JSON body
- Manager assignment scoping is easy to over-build; this feature does not filter by assigned property/client
- Staff currently has `files:write` denied in the matrix; Document write is Admin/Manager only

## Cross-module impact

- Consumes Foundation Files (file_objects); does not own blob storage
- Introduces shared `LinkedEntityType` used later by Workflow, Collaboration, Executive
- Property/Client detail pages are not updated (document-003)
- Permission codes must be merged into `permission-matrix.json` when Module 8 lands

## Test plan

| AC | Check |
|----|--------|
| 1 | Migration + matrix; login as admin and staff; inspect permissions |
| 2 | POST as `admin` with file + title + category → 201, version 1, two DB rows |
| 3 | POST as `staff` → 403 `FORBIDDEN_ROLE` |
| 4–5 | List after create; filter category; UI table updates without reload |
| 6 | GET `:id` includes versions[0].versionNumber === 1 |
| 7 | POST `linkedEntityType=Foo` → 400; omit both → 201 with nulls |
| 8 | Missing file / missing title / >10 MiB → 400 |
| 9 | `file_objects` row exists; Document.fileObjectId matches; no extra storage adapter |

Service unit tests: create success, permission denial, validation of linkedEntityType. One frontend render test that `/documents` does not crash with empty seed data.
