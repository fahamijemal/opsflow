# Tasks: Upload + create document

| Field | Value |
|-------|-------|
| Spec | ./document-001-upload-create.md |
| Plan | ./document-001-upload-create-plan.md |

## Tasks

- [x] 1. Prisma `Document` + `DocumentVersion` + migration; seed `documents:read` / `documents:write` (depends: —)
- [x] 2. Shared types: `LinkedEntityType`, `DocumentDto`, permission codes, `API_PATHS.documents` (depends: —)
- [x] 3. Documents Nest module: POST create (Files service + transaction), GET list, GET by id; RBAC (depends: 1, 2)
- [x] 4. Service unit tests: create, list, get, `FORBIDDEN_ROLE` on write as member, invalid `linkedEntityType` (depends: 3)
- [x] 5. Web `/documents` page: TanStack Table, category filter, upload form, query invalidation; home link (depends: 2, 3)
- [x] 6. Verify acceptance criteria in `document-001-upload-create.md`; update module README backlog to implemented when done (depends: 1–5)

## Notes

Implement only listed tasks. Do not add version upload, secure download, or property-detail linking. Spec changes require re-approval.
