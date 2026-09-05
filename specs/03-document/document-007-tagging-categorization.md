# Feature: Document Tagging & Categorization

| Field | Value |
|-------|-------|
| Module | Document Management |
| Owner | Fahami Jemal Harun |
| Status | approved |
| Spec ID | document-007 |

## Goal

Provide multi-tag metadata classification for documents to allow flexible, structured filtering across linked entities (properties, clients, workflows).

## Out of scope

- Automated AI tag suggestions.
- Cross-tenant tag sharing.

## Actors & permissions

| Actor | Can |
|-------|-----|
| Admin / Manager | Add, remove, and update tags on documents |
| Staff | Read and filter documents by tags |

## Data

- Extend `Document` schema with a array field or relation `tags` (`String[]` / `DocumentTag`).

## API / UI contract

### API

- `PATCH /api/v1/documents/:id/tags` — Update tags array for a document
- `GET /api/v1/documents?tags=...` — Filter documents by one or more tags

### UI

- Filter pill selector on `DS-DOC-LIST`
- Multi-select tag input on `DS-DOC-DETAIL` and upload modal

## Acceptance criteria

1. Admin/Manager can add or remove tags on a document record.
2. Filtering by tag on the Document List UI displays only matching documents.
3. Tags persist correctly on document update without losing version history.
