# OpsFlow — Domain Model

**Status:** draft (SRS v1.0 §3.7, §4)  
**Canonical:** [srs.md](./srs.md)  
**Rule:** Entities have a single owning module. Cross-module references use shared IDs and the polymorphic convention.

## Polymorphic link targets

Shared `linkedEntityType` union (in `packages/types/`):

```ts
type LinkedEntityType = "Property" | "Client" | "Document" | "WorkflowInstance";
```

Used by: `Document`, `WorkflowInstance`, `Comment`, `ExecutiveNote`.

## Module 8 — User & Access Management

| Entity | Description |
|--------|-------------|
| User | Account with name, email, phone, department, role, status |
| LoginActivity | Login attempt log (timestamp, success, ipAddress) |
| PermissionMatrix | Versioned config at `packages/config/permission-matrix.json` (not a DB table) |

Roles: **Admin**, **Manager**, **Staff**. Executive/CEO uses Admin-tier access.

## Module 1 — Property Management

| Entity | Description |
|--------|-------------|
| Property | Institutional asset (name, address, type, size, status) |
| MaintenanceRequest | Per-property maintenance with status and priority |
| OccupancyRecord | Who/what occupied a property and when |

Property status: Available, Occupied, Under Maintenance, Decommissioned.

## Module 2 — Customer / Client Management

| Entity | Description |
|--------|-------------|
| Client | Individual or organization client record |
| ContactLog | Calls, meetings, emails per client |

Client status: Lead, Active, Inactive, Archived.

## Module 3 — Document Management

| Entity | Description |
|--------|-------------|
| Document | Logical document with category and polymorphic link |
| DocumentVersion | Version history for a document |

## Module 4 — Workflow Automation

| Entity | Description |
|--------|-------------|
| WorkflowTemplate | Named template with ordered stages (JSON) |
| WorkflowInstance | Running workflow with polymorphic link and current stage |
| WorkflowTransition | Audit row for each stage change |

## Module 5 — Business Intelligence

| Entity | Description |
|--------|-------------|
| ReportSnapshot | Optional cached/exported report (reportType, dateRange, dataJson) |

Primarily read-only aggregation — no operational entity ownership.

## Module 6 — Real-Time Collaboration

| Entity | Description |
|--------|-------------|
| Comment | Thread entry with polymorphic link |
| Notification | In-app alert for a user |

## Module 7 — Executive Decision Support

| Entity | Description |
|--------|-------------|
| ExecutiveNote | Decision/note attached to a flagged item via polymorphic link |

Primarily reads aggregated data from Modules 1, 2, 4, 5.

## Core relationships

```text
User 1──* LoginActivity
User 1──* Comment
User 1──* Notification
User 1──* ExecutiveNote
User uploads Document

Property 1──* MaintenanceRequest
Property 1──* OccupancyRecord ──* Client

Client 1──* ContactLog

WorkflowTemplate 1──* WorkflowInstance ──* WorkflowTransition
WorkflowInstance ── (linkedEntityType, linkedEntityId) ── Property | Client | Document

Document ── (linkedEntityType, linkedEntityId) ── Property | Client | WorkflowInstance
Document 1──* DocumentVersion

Comment ── (linkedEntityType, linkedEntityId) ── Property | Client | Document | WorkflowInstance
ExecutiveNote ── (linkedEntityType, linkedEntityId) ── flagged entities
```

## Naming

- IDs: UUID
- Timestamps: `createdAt`, `updatedAt` (UTC)
- Soft delete: archive/status fields where specified (Property archive, Client Archived, User deactivated)

## Legacy foundation entities

