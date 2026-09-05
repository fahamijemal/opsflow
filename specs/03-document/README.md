# Module 03 — Document Management

**Module Owner:** Fahami Jemal Harun  
**Status:** draft (SRS v1.0 §4.3)  
**API prefix:** `/api/v1/documents`  
**Canonical:** [../00-product/srs.md](../00-product/srs.md)

**Purpose:** Centralized, versioned document storage and retrieval for contracts, reports, and institutional records — the shared filing cabinet every other module links into.

## Core features (prioritized)

| Priority | Feature |
|---|---|
| Must | Upload, categorize, and store documents with metadata (title, category, linked entity, uploader) |
| Must | Link a document to a Property, Client, or Workflow item via the shared polymorphic reference pattern ([§3.3](../00-product/architecture.md#polymorphic-association-convention)) |
| Must | Version history — uploading a new version of an existing document preserves prior versions |
| Should | Full-text search across document titles and metadata |
| Must | Access-controlled download links |
| Could | Document preview for PDF and image formats only; all other formats show a download link with no preview attempt |

## Data model (key entities)

- `Document` (id, title, category, fileUrl, version, linkedEntityType, linkedEntityId, uploadedBy, createdAt)
- `DocumentVersion` (id, documentId, fileUrl, versionNumber, uploadedBy, createdAt)

## Required API endpoints (NestJS, REST)

- `GET /documents` — filterable by category and linked entity
- `GET /documents/:id` — document detail with version history
- `POST /documents` — upload new document
- `POST /documents/:id/versions` — upload new version of existing document
- `GET /documents/:id/download` — secure, permission-checked download

## Access & permissions

| Role | Access |
|---|---|
| Admin | Full CRUD across all documents |
| Manager | Upload/edit documents for their assigned properties/clients only |
| Staff | View and download only, no upload/delete |

## Acceptance criteria (testable)

- A document uploaded and linked to a Property appears on that property's detail page within the same session, with no manual refresh.
- Uploading a new version does not delete the previous version — both remain accessible via the version history list.
- Search returns correct results by partial, case-insensitive title match.
- Download links respect role-based permission checks; an unauthorized download attempt returns HTTP 403.

## Depends on

- Module 8 (User & Access) — RBAC
- Polymorphic targets: Property, Client, WorkflowInstance (Modules 1, 2, 4)

## Frontend

- Route: `apps/web/app/(dashboard)/documents/`
- Design: [design-system.md §5.5](../00-product/design-system.md#55-module-3--document) — `DS-DOC-LIST`, `DS-DOC-DETAIL`
- Shell/tokens: [ui-001](../00-product/ui-001-dashboard-shell-auth.md)

## Feature backlog (granular specs)

| Spec ID | Feature | Status |
|---------|---------|--------|
| document-001 | Upload + create document | implemented — [spec](./document-001-upload-create.md) · [plan](./document-001-upload-create-plan.md) · [tasks](./document-001-upload-create-tasks.md) |
| document-002 | Version document | implemented — [spec](./document-002-version.md) · [plan](./document-002-version-plan.md) · [tasks](./document-002-version-tasks.md) |
| document-003 | Polymorphic link to entity | implemented — [spec](./document-003-polymorphic-link.md) · [plan](./document-003-polymorphic-link-plan.md) · [tasks](./document-003-polymorphic-link-tasks.md) |
| document-004 | Secure download | implemented — [spec](./document-004-secure-download.md) · [plan](./document-004-secure-download-plan.md) · [tasks](./document-004-secure-download-tasks.md) |
| document-005 | Title/metadata search | implemented — [spec](./document-005-title-metadata-search.md) · [plan](./document-005-title-metadata-search-plan.md) · [tasks](./document-005-title-metadata-search-tasks.md) |
| document-006 | PDF/image preview | implemented — [spec](./document-006-preview.md) · [plan](./document-006-preview-plan.md) · [tasks](./document-006-preview-tasks.md) |
| document-007 | Document Tagging & Categorization | approved — [spec](./document-007-tagging-categorization.md) |
| document-008 | Document Expiration & Renewal Alerts | approved — [spec](./document-008-expiration-renewal-alerts.md) |

## How to add a feature

1. Copy `../_templates/feature.md` → `./<slug>.md`
2. Approve → plan → tasks → implement → verify
