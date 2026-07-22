# Tasks: Secure document download

| Field | Value |
|-------|-------|
| Spec | ./document-004-secure-download.md |
| Plan | ./document-004-secure-download-plan.md |

## Tasks

- [x] 1. Shared `API_PATHS.documentDownload` (depends: —)
- [x] 2. DocumentsService.getDownload + GET `:id/download` stream (depends: 1)
- [x] 3. Update toDto fileUrl to document download paths (depends: 1)
- [x] 4. Web detail/version download actions (depends: 1, 2)
- [x] 5. Unit + smoke ACs; mark README implemented (depends: 2, 3, 4)

## Notes

Implement only listed tasks.
