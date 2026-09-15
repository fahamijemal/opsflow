# Module 09 — Service Catalog & Requests

**Module Owner:** TBD — coordinator assign  
**Status:** approved (SRS extended — client portal + tech-firm services; coordinator sign-off 2026-09-15)  
**API prefix:** `/api/v1/services`, `/api/v1/service-requests`  
**Canonical:** [../00-product/srs.md](../00-product/srs.md)

**Purpose:** Let the technology/service firm publish a catalog of software/IT services and accept **ServiceRequests** from customers (portal or staff-on-behalf). Each request drives delivery through Module 4 workflows. OpsFlow is **not** a marketplace; the firm is the sole provider.

## Canonical chain

`Client` → `Service` (catalog) → `ServiceRequest` → `WorkflowInstance` → completed

## Core features (prioritized)

| Priority | Feature |
|---|---|
| Must | Service catalog CRUD (Draft / Published / Retired) |
| Must | Published catalog browse for portal clients |
| Must | ServiceRequest create/list/get with scoping (client own / staff all) |
| Must | Auto-start default delivery workflow on request submit when template configured |
| Must | Request detail with docs, workflow progress, slaState |
| Must | Portal My Services list |
| Must | Request comment thread (client-visible) |
| Must | Staff request queue (assigned, status, slaState) |
| Should | Seed catalog examples (web, mobile, custom software, cloud, AI, security, consulting) |

## Data model (key entities)

- `Service` — catalog offering
- `ServiceRequest` — customer engagement
- `RequestComment` — thread on a request

See [data-model.md](../00-product/data-model.md).

## Required API endpoints (NestJS, REST)

- `GET/POST /services`, `GET/PATCH /services/:id`
- `POST /service-requests`, `GET /service-requests`, `GET/PATCH /service-requests/:id`
- `GET/POST /service-requests/:id/comments`

## Access & permissions

| Role | Access |
|---|---|
| Admin / Manager | Full catalog write; all requests; queue |
| Staff | Read catalog; work assigned requests; comment |
| Client | Read Published catalog; create/read own requests; comment on own requests |

## Acceptance criteria (module-level)

- A portal client can submit a request for “Custom Software Development” and see it under My Services with workflow progress.
- Staff can filter the request queue by `assignedTo=me`, `status`, and `slaState`.
- Request comments are visible to the client and staff on that request; distinct from workflow stage-advance comments.

## Depends on

- Module 8 — client role + auth
- Module 2 — Client record
- Module 4 — workflow templates / instances
- Module 6 — notifications (collab-005)
- Module 3 — documents linked to ServiceRequest

## Out of scope (explicit)

- Payments / invoicing
- Estimate amount as stored financial artifact
- Post-completion ratings
- Private staff-only notes
- Automated SLA escalation

## Frontend

- Staff: `apps/web/app/(dashboard)/services/`, `/service-requests/`
- Portal: `/portal/services`, `/portal/my-services`, `/portal/service-requests/[id]`
- Design: `DS-SERVICE-CATALOG`, `DS-REQUEST-DETAIL`, `DS-MY-SERVICES`, `DS-REQUEST-QUEUE`

## Feature backlog (granular specs)

| Spec ID | Feature | Status |
|---------|---------|--------|
| service-001 | Service catalog CRUD | implemented — [spec](./service-001-catalog-crud.md) · [plan](./service-001-catalog-crud-plan.md) · [tasks](./service-001-catalog-crud-tasks.md) |
| service-002 | Published catalog for portal | implemented — [spec](./service-002-published-catalog.md) · [plan](./service-002-published-catalog-plan.md) · [tasks](./service-002-published-catalog-tasks.md) |
| service-003 | ServiceRequest CRUD + auto workflow start | implemented — [spec](./service-003-service-request-crud.md) · [plan](./service-003-service-request-crud-plan.md) · [tasks](./service-003-service-request-crud-tasks.md) |
| service-004 | Request detail | implemented — [spec](./service-004-request-detail.md) · [plan](./service-004-request-detail-plan.md) · [tasks](./service-004-request-detail-tasks.md) |
| service-005 | Portal My Services | implemented — [spec](./service-005-portal-my-services.md) · [plan](./service-005-portal-my-services-plan.md) · [tasks](./service-005-portal-my-services-tasks.md) |
| service-006 | Request comment thread | implemented — [spec](./service-006-request-comments.md) · [plan](./service-006-request-comments-plan.md) · [tasks](./service-006-request-comments-tasks.md) |
| service-007 | Staff request queue | implemented — [spec](./service-007-staff-request-queue.md) · [plan](./service-007-staff-request-queue-plan.md) · [tasks](./service-007-staff-request-queue-tasks.md) |

## How to add a feature

1. Copy `../_templates/feature.md` → `./<slug>.md`
2. Approve → plan → tasks → implement → verify
