# Module 02 — Customer / Client Management

**Module Owner:** Hamid Abdureshid  
**Status:** draft (SRS v1.0 §4.2)  
**API prefix:** `/api/v1/clients`  
**Canonical:** [../00-product/srs.md](../00-product/srs.md)

**Purpose:** Central client relationship record — the single source of truth for who GoldenAge's clients are and their history with the organization.

## Core features (prioritized)

| Priority | Feature |
|---|---|
| Must | Create, edit, and view client profiles (individual or organization) |
| Must | Link clients to properties, documents, and workflow items across other modules |
| Must | Contact log — record of calls, meetings, and emails per client with timestamps |
| Must | Client status pipeline: Lead, Active, Inactive, Archived |
| Must | Searchable client directory using TanStack Table with column sorting |
| Should | Client detail page aggregating everything linked to them across the whole platform |

## Data model (key entities)

- `Client` (id, name, type [individual/organization], email, phone, status, createdAt)
- `ContactLog` (id, clientId, type [call/meeting/email], notes, createdBy, createdAt)

## Required API endpoints (NestJS, REST)

- `GET /clients` — paginated, searchable list
- `GET /clients/:id` — client profile with all linked records
- `POST /clients` — create client
- `PATCH /clients/:id` — update client
- `POST /clients/:id/contact-log` — add contact log entry

## Access & permissions

| Role | Access |
|---|---|
| Admin & Manager | Full CRUD |
| Staff | Create and edit contact logs only, read-only on client core data |

## Acceptance criteria (testable)

- A new client can be created and located by an exact or partial match on name or email within the same session.
- Client detail page correctly aggregates linked properties and documents from other modules via shared IDs.
- Contact log entries display in reverse-chronological order with the correct author.

## Depends on

- Module 8 (User & Access) — RBAC
- Consumed by: Property (OccupancyRecord), Document, Workflow, BI, Executive

## Frontend

- Route: `apps/web/app/(dashboard)/clients/`
- Design: [design-system.md §5.4](../00-product/design-system.md#54-module-2--customer) — `DS-CLIENT-LIST`, `DS-CLIENT-DETAIL`
- Shell/tokens: [ui-001](../00-product/ui-001-dashboard-shell-auth.md)

## Feature backlog (granular specs)

| Spec ID | Feature | Status |
|---------|---------|--------|
| customer-001 | CRUD client | implemented |
| customer-002 | List/search (TanStack Table) | implemented |
| customer-003 | Contact log | implemented |
| customer-004 | Client detail + cross-module aggregation | implemented |

## How to add a feature

1. Copy `../_templates/feature.md` → `./<slug>.md`
2. Get **approved** → plan → tasks → implement → verify
