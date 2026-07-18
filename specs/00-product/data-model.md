# OpsFlow — Data Model (PostgreSQL)

**Status:** draft (SRS v1.0)  
**Database:** single PostgreSQL instance, one shared Prisma schema  
**Canonical:** [srs.md](./srs.md), [domain-model.md](./domain-model.md)

## Schema ownership

| Table group | Owner module | Others may |
|-------------|--------------|------------|
| `User`, `LoginActivity` | 08-access | Reference `userId` |
| `Property`, `MaintenanceRequest`, `OccupancyRecord` | 01-property | Reference IDs |
| `Client`, `ContactLog` | 02-customer | Reference `clientId` |
| `Document`, `DocumentVersion` | 03-document | Reference `documentId`; polymorphic links |
| `WorkflowTemplate`, `WorkflowInstance`, `WorkflowTransition` | 04-workflow | Reference instance IDs; polymorphic links |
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

## Polymorphic columns

Tables using polymorphic associations:

| Table | Columns | Valid `linkedEntityType` values |
|-------|---------|--------------------------------|
| Document | `linkedEntityType`, `linkedEntityId` | Property, Client, WorkflowInstance |
| WorkflowInstance | `linkedEntityType`, `linkedEntityId` | Property, Client, Document |
| Comment | `linkedEntityType`, `linkedEntityId` | Property, Client, Document, WorkflowInstance |
| ExecutiveNote | `linkedEntityType`, `linkedEntityId` | Property, Client, Document, WorkflowInstance |

Backend must validate against the shared enum in `packages/types/` before insert.

## Indexes

- Index foreign keys used in list filters
- Composite index on `(linkedEntityType, linkedEntityId)` for polymorphic lookups
- Index `userId` on Notification, Comment, LoginActivity

## Migrations

- All schema changes via Prisma migrations in `prisma/`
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
