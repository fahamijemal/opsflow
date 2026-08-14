# Feature: Title/metadata search

| Field | Value |
|-------|-------|
| Module | Document |
| Owner | Fahami Jemal Harun |
| Status | implemented |
| Spec ID | document-005 |
| Priority | Should (SRS v1.0 §4.3) |

## Goal

An authenticated user with `documents:read` can filter the document list with a partial, case-insensitive search across **title** and **category** metadata.

## Out of scope

- Full-text search inside file bytes
- PDF/image preview — Could, later
- Manager assignment scoping
- New endpoints — extends existing `GET /documents`

## Actors & permissions

| Code | Can search |
|------|------------|
| `documents:read` | Yes — `q` query param on list |

## API / UI contract

### API

`GET /documents?q=<text>` — optional; when present, returns rows where **title** or **category** contains `q` (case-insensitive). Combines with existing `category`, `linkedEntityType`, and `linkedEntityId` filters (AND).

### UI

- `/documents` filter form: search input bound to `q`
- TanStack Query key includes `q`

## Acceptance criteria

1. `GET /documents?q=lease` returns documents whose title contains `lease` (any case).
2. `GET /documents?q=CONTRACT` returns documents whose category contains `contract`.
3. Search combines with category / link filters (AND).
4. `/documents` search field updates the table after Apply without a full page reload.

## Dependencies

- document-001 (list endpoint)
- document-003 (link filters unchanged)
