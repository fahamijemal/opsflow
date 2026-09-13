# OpsFlow — Domain Model

**Status:** draft (SRS v1.0 §3.7, §4 — extended for client portal + Module 9)  
**Canonical:** [srs.md](./srs.md)  
**Rule:** Entities have a single owning module. Cross-module references use shared IDs and the polymorphic convention.

## Polymorphic link targets

Shared `linkedEntityType` union (in `packages/types/`):

```ts
type LinkedEntityType =
  | "Property"
  | "Client"
  | "Document"
  | "WorkflowInstance"
  | "Service"
  | "ServiceRequest";
```

Used by: `Document`, `WorkflowInstance`, `Comment`, `ExecutiveNote`, and Module 6 notifications’ optional link fields.

Prefer linking delivery workflows and client-uploaded files to **`ServiceRequest`** (not the catalog `Service`).

## Module 8 — User & Access Management

| Entity | Description |
|--------|-------------|
| User | Account with name, email, phone, department, role, status; optional `clientId` for portal users |
| LoginActivity | Login attempt log (timestamp, success, ipAddress) |
| PermissionMatrix | Versioned config at `packages/config/permission-matrix.json` (not a DB table) |

Roles: **Admin**, **Manager**, **Staff**, **Client**. Executive/CEO uses Admin-tier access. Staff users have `clientId` null; portal users have `role=client` and a linked Client (1:1 in v1).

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
| Client | Individual or organization customer record (full profile fields per customer-005) |
| ContactLog | Calls, meetings, emails per client (staff CRM) |

Client status: Lead, Active, Inactive, Archived.

## Module 3 — Document Management

| Entity | Description |
|--------|-------------|
| Document | Logical document with category and polymorphic link |
| DocumentVersion | Version history for a document |

## Module 4 — Workflow Automation

| Entity | Description |
|--------|-------------|
| WorkflowTemplate | Named template with ordered stages (JSON); may be default for a Service |
| WorkflowInstance | Running workflow with polymorphic link and current stage |
| WorkflowTransition | Audit row for each stage change |

Derived (not stored): `slaState` = `onTrack` \| `dueSoon` \| `breached` from stage `dueInDays` vs stage-entry time.

## Module 9 — Service Catalog & Requests

| Entity | Description |
|--------|-------------|
| Service | Catalog offering (e.g. Custom Software Development) |
| ServiceRequest | A customer’s engagement to deliver a chosen Service |
| RequestComment | Client-visible message thread on a ServiceRequest |

Service status: Draft, Published, Retired.  
ServiceRequest status: Submitted, InReview, InDelivery, Completed, Cancelled.

## Module 5 — Business Intelligence

| Entity | Description |
|--------|-------------|
| ReportSnapshot | Optional cached/exported report (reportType, dateRange, dataJson) |

Primarily read-only aggregation — no operational entity ownership. ServiceRequest KPIs are Should / later.

## Module 6 — Real-Time Collaboration

| Entity | Description |
|--------|-------------|
| Comment | Polymorphic thread entry (entity notes; distinct from RequestComment) |
| Notification | In-app alert for a user (stage, request comment, SLA) |

## Module 7 — Executive Decision Support

| Entity | Description |
|--------|-------------|
| ExecutiveNote | Decision/note attached to a flagged item via polymorphic link |

Primarily reads aggregated data from Modules 1, 2, 4, 5 (and later 9).

## Core relationships

```text
User 1──* LoginActivity
User 0..1── Client          (portal: User.clientId)
User 1──* Comment
User 1──* Notification
User 1──* ExecutiveNote
User 1──* RequestComment
User uploads Document

Property 1──* MaintenanceRequest
Property 1──* OccupancyRecord ──* Client

Client 1──* ContactLog
Client 1──* ServiceRequest

Service 1──* ServiceRequest
Service 0..1── WorkflowTemplate   (defaultWorkflowTemplateId)
ServiceRequest 0..1── WorkflowInstance
ServiceRequest 1──* RequestComment

WorkflowTemplate 1──* WorkflowInstance ──* WorkflowTransition
WorkflowInstance ── (linkedEntityType, linkedEntityId) ── Property | Client | Document | Service | ServiceRequest

Document ── (linkedEntityType, linkedEntityId) ── Property | Client | WorkflowInstance | Service | ServiceRequest
Document 1──* DocumentVersion

Comment ── (linkedEntityType, linkedEntityId) ── Property | Client | Document | WorkflowInstance | Service | ServiceRequest
ExecutiveNote ── (linkedEntityType, linkedEntityId) ── flagged entities
```

## Naming

- IDs: UUID
- Timestamps: `createdAt`, `updatedAt` (UTC)
- Soft delete: archive/status fields where specified (Property archive, Client Archived, User deactivated, Service Retired)

## Legacy foundation entities
