# Tasks: Title/metadata search

| Field | Value |
|-------|-------|
| Spec | ./document-005-title-metadata-search.md |
| Plan | ./document-005-title-metadata-search-plan.md |

## Tasks

- [x] 1. DocumentsService `q` filter on list (depends: —)
- [x] 2. Controller `@Query('q')` (depends: 1)
- [x] 3. Service unit tests for title/category search (depends: 1)
- [x] 4. Web `/documents` search input + query key (depends: 2)
- [x] 5. Verify ACs; mark README implemented (depends: 1–4)

## Notes

Implement only listed tasks. Do not add file-content search or preview.
