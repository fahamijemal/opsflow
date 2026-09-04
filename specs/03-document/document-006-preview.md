# Feature: Document PDF/image preview

| Field | Value |
|-------|-------|
| Module | Document |
| Owner | Fahami Jemal Harun |
| Status | implemented |
| Spec ID | document-006 |
| Priority | Could (SRS v1.0 §4.3) |

## Goal

On document detail (`DS-DOC-DETAIL`), preview PDF and image files inline. Other MIME types show a download affordance only — no preview attempt.

## Out of scope

- Office / video / audio preview
- Server-side thumbnail generation
- New download endpoints (reuse `GET /documents/:id/download`)
- Changing attachment disposition for the download button

## Actors & permissions

| Actor | Can |
|-------|-----|
| `documents:read` | Load preview via existing download (same as download) |
| Missing permission | No detail / no preview |

## Data

No schema changes. Use current version `contentType` from `DocumentDto.versions` (already on `DocumentVersionDto`).

## API / UI contract

### API

- No new routes. Preview fetches `GET /api/v1/documents/:id/download` (optional `versionNumber`) as a blob with the bearer token.

### UI

- Route: `/documents/[id]`
- If current version `contentType` is `application/pdf` → embed PDF (`iframe` or `<object>` with blob URL)
- If `contentType` starts with `image/` → `<img>` with blob URL
- Else → muted message: “Preview not available for this file type” + Download button
- Loading / error states; revoke blob URLs on unmount
- Design: `DS-DOC-DETAIL`

## Acceptance criteria

1. PDF documents show an inline preview on the detail page for users with `documents:read`.
2. Image documents (e.g. `image/png`, `image/jpeg`, `image/webp`) show an inline image preview.
3. Non-PDF/non-image types do not attempt embed; user can still download.
4. Unauthorized users cannot load preview content (same 403 as download).

## Dependencies

- document-001, document-004

## Open questions

- None.
