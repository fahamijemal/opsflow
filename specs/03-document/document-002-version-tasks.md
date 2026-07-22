# Tasks: Version document

| Field | Value |
|-------|-------|
| Spec | ./document-002-version.md |
| Plan | ./document-002-version-plan.md |

## Tasks

- [x] 1. Shared `API_PATHS.documentVersions(id)` (depends: —)
- [x] 2. Nest `POST /documents/:id/versions`: in-tenant lookup, Files upload, transaction increment; RBAC `documents:write` (depends: 1)
- [x] 3. Service unit tests: increment, preserve prior version, `DOCUMENT_NOT_FOUND`, invalid file (depends: 2)
- [x] 4. Web `/documents/:id` history + version upload; list title links; query invalidation (depends: 1, 2)
- [x] 5. Verify acceptance criteria in `document-002-version.md`; update module README backlog to implemented when done (depends: 1–4)

## Notes

Implement only listed tasks. Do not add download, search, metadata edits, or entity linking. Spec changes require re-approval.
