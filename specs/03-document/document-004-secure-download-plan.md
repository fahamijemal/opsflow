# Plan: Secure document download

| Field | Value |
|-------|-------|
| Spec | ./document-004-secure-download.md |
| Status | approved |

## Approach

Add `DocumentsService.getDownload` that resolves document (+ optional version) to a `fileObjectId`, then streams via `FilesService.getContent`. Update DTO `fileUrl`s. Wire download buttons on the detail page using authenticated fetch → blob.

## Files / areas touched

- `packages/shared` — `API_PATHS.documentDownload`
- `apps/api/src/documents/` — service + controller stream
- `apps/web/src/app/documents/[id]/page.tsx` + versions component
- Unit tests for missing doc / version resolution

## Risks

- Nest route order: `:id/download` must be registered before bare `:id` is fine as separate path segment
- Browser download needs Authorization header — use fetch+blob, not bare `<a href>`

## Cross-module impact

- None

## Test plan

| AC | Check |
|----|--------|
| 1 | GET download as admin → 200 file |
| 2 | staff without documents:read N/A (staff has read); use unassigned → 403 |
| 3 | bad id → 404 |
| 4 | versionNumber=1 after v2 → old bytes |
| 5 | create DTO fileUrl contains `/documents/.../download` |
| 6 | UI download buttons |
