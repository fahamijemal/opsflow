# OpsFlow — Data Model (PostgreSQL)

**Status:** draft (SRS v1.0 — extended for client portal + Module 9)  
**Database:** single PostgreSQL instance, one shared Prisma schema  
**Canonical:** [srs.md](./srs.md), [domain-model.md](./domain-model.md)

## Schema ownership

| Table group | Owner module | Others may |
|-------------|--------------|------------|
| `User`, `LoginActivity` | 08-access | Reference `userId`; `User.clientId` → Client |
| `Property`, `MaintenanceRequest`, `OccupancyRecord` | 01-property | Reference IDs |
| `Client`, `ContactLog` | 02-customer | Reference `clientId` |
| `Document`, `DocumentVersion` | 03-document | Reference `documentId`; polymorphic links |
| `WorkflowTemplate`, `WorkflowInstance`, `WorkflowTransition` | 04-workflow | Reference instance IDs; polymorphic links |
| `Service`, `ServiceRequest`, `RequestComment` | 09-service | Reference IDs; polymorphic links to ServiceRequest |
| `ReportSnapshot` | 05-bi | Read-only aggregation |
| `Comment`, `Notification` | 06-collaboration | Polymorphic links |
| `ExecutiveNote` | 07-executive | Polymorphic links |

Permission matrix: `packages/config/permission-matrix.json` (not a DB table).

## Baseline columns

Every operational table should include unless justified otherwise:

- `id` UUID PK
- `createdAt`, `updatedAt` timestamptz
- Soft delete / archive via status or `deletedAt` where the module spec requires it

Single internal deployment — no `tenant_id` on module tables.

## Module 9 tables (summary)

### `Service`

| Column | Type | Notes |
|--------|------|-------|
| id | UUID PK | |
| name | text | required |
| description | text | |
| category | text | software \| mobile \| web \| cloud \| consulting \| security \| ai \| other |
| status | text | Draft \| Published \| Retired |
| defaultWorkflowTemplateId | UUID NULL | FK → WorkflowTemplate |
| estimatedDurationDays | int NULL | optional |
| createdAt / updatedAt | timestamptz | |

### `ServiceRequest`

| Column | Type | Notes |
|--------|------|-------|
| id | UUID PK | |
| clientId | UUID FK → Client | |
| serviceId | UUID FK → Service | |
| title | text | |
| description | text | |
| budgetNote | text NULL | free-text; not a financial artifact |
| expectedTimelineNote | text NULL | |
| status | text | Submitted \| InReview \| InDelivery \| Completed \| Cancelled |
| workflowInstanceId | UUID NULL | FK → WorkflowInstance |
| assignedStaffUserId | UUID NULL | FK → User; staff queue |
| createdByUserId | UUID FK → User | |
| createdAt / updatedAt | timestamptz | |

### `RequestComment`

| Column | Type | Notes |
|--------|------|-------|
| id | UUID PK | |
| serviceRequestId | UUID FK → ServiceRequest | |
| authorUserId | UUID FK → User | |
| body | text | |
| createdAt | timestamptz | |

### `User` addition

| Column | Type | Notes |
|--------|------|-------|
| clientId | UUID NULL | FK → Client; set for role `client`; unique when non-null (1:1 v1) |

### `Client` additions (customer-005)

Optional/extended profile: `address`, `city`, `country`, `companyName`, `jobTitle`, `notes`, `website`, `assignedManagerUserId` (FK → User).

## Polymorphic columns

Tables using polymorphic associations:

| Table | Columns | Valid `linkedEntityType` values |
|-------|---------|--------------------------------|
| Document | `linkedEntityType`, `linkedEntityId` | Property, Client, WorkflowInstance, Service, ServiceRequest |
| WorkflowInstance | `linkedEntityType`, `linkedEntityId` | Property, Client, Document, Service, ServiceRequest |
| Comment | `linkedEntityType`, `linkedEntityId` | Property, Client, Document, WorkflowInstance, Service, ServiceRequest |
| ExecutiveNote | `linkedEntityType`, `linkedEntityId` | Property, Client, Document, WorkflowInstance, Service, ServiceRequest |
| Notification | optional link fields | Same union when deep-linking |

Backend must validate against the shared enum in `packages/types/` before insert.

## Indexes

- Index foreign keys used in list filters
- Composite index on `(linkedEntityType, linkedEntityId)` for polymorphic lookups
- Index `userId` on Notification, Comment, LoginActivity
- Index `ServiceRequest(clientId)`, `ServiceRequest(assignedStaffUserId)`, `ServiceRequest(status)`
- Unique partial index on `User.clientId` where not null

## Migrations

- All schema changes via Prisma migrations in `prisma/` (or app schema path in use)
- Feature specs that need schema list **migration notes** and owning module
- No manual prod schema edits
- Each module adds models under a clearly commented section in `schema.prisma`

## Cross-module integrity

- Application-level validation of polymorphic targets
- BI (Module 5) and Executive (Module 7) read via SQL queries/views — no manual duplication
- Cascades across module boundaries require explicit approval in both specs

## BI / Executive reads

- Module 5: direct reads from operational tables for KPIs and charts
- Module 7: aggregated reads from Modules 1, 2, 4, 5; writes only to `ExecutiveNote`
- Module 9 metrics: Should / later unless a feature spec adds them
