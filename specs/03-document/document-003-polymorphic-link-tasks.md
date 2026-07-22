# Tasks: Polymorphic link to entity

| Field | Value |
|-------|-------|
| Spec | ./document-003-polymorphic-link.md |
| Plan | ./document-003-polymorphic-link-plan.md |

## Tasks

- [x] 1. Shared `DOCUMENT_LINK_ENTITY_TYPES` + `isDocumentLinkEntityType` (depends: —)
- [x] 2. Documents service validates create/list filters against that subset (depends: 1)
- [x] 3. Service unit tests: store Property link, reject `Document` type, filter list by pair (depends: 2)
- [x] 4. Web upload + list filter + table/detail display; query key includes link filters (depends: 1)
- [x] 5. Verify acceptance criteria; update module README backlog (depends: 1–4)

## Notes

Implement only listed tasks. Do not add Property/Client/Workflow tables, existence lookups, or download/search. Spec changes require re-approval.
