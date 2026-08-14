# Plan: Title/metadata search

| Field | Value |
|-------|-------|
| Spec | ./document-005-title-metadata-search.md |
| Status | approved |

## Approach

Add optional `q` to `DocumentsService.list` using Prisma `OR` on `title` and `category` with `contains` + `insensitive` mode — same pattern as Property/Client list search. Wire controller query param and web filter input.

## Files / areas touched

- `apps/api/src/documents/documents.service.ts` — `buildListWhere`, `q` filter
- `apps/api/src/documents/documents.controller.ts` — `@Query('q')`
- `apps/api/src/documents/documents.service.spec.ts` — search unit tests
- `apps/web/src/app/documents/page.tsx` — search input + query key
- `specs/03-document/README.md` — mark document-005 implemented

## Test plan

| AC | Check |
|----|--------|
| 1 | Service: title partial match, case-insensitive |
| 2 | Service: category partial match |
| 3 | Service: `q` + exact category AND |
| 4 | Web: `q` in query params (manual / existing list flow) |
