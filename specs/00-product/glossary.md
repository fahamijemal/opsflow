# Glossary

**Status:** draft (SRS v1.0 §12 — extended for client portal + Module 9)  
**Canonical:** [srs.md](./srs.md#12-glossary)

| Term | Definition |
|---|---|
| RBAC | Role-Based Access Control — restricting actions based on a user's assigned role. |
| SRS | Software Requirements Specification — [srs.md](./srs.md). |
| Monorepo | A single repository containing multiple applications and shared packages. |
| DTO | Data Transfer Object — a typed object defining the shape of API request/response data. |
| Polymorphic association | A database pattern letting one table (e.g. Document) link to multiple different entity types (Property, Client, ServiceRequest, Workflow), governed in OpsFlow by the convention in [architecture.md](./architecture.md#polymorphic-association-convention). |
| Soft delete | Marking a record as archived/inactive rather than permanently removing it from the database. |
| DFD | Data Flow Diagram — shows how data moves between processes, stores, and external entities in a system (Section 3.5). |
| Client (record) | CRM entity for a customer of the firm (Module 2). Distinct from the **Client** RBAC role. |
| Client (role) | Portal user role (`role=client`) linked via `User.clientId` to a Client record. |
| Service | Catalog offering the firm sells/delivers (e.g. Mobile App Development). Module 9. |
| ServiceRequest | A specific customer engagement to deliver a chosen Service (title, requirements, status, linked workflow). |
| RequestComment | Client-visible message on a ServiceRequest thread (not a workflow stage-advance comment). |
| slaState | Derived stage timing state: `onTrack`, `dueSoon`, or `breached` — visibility only in v1; no auto-escalation. |
| Client portal | Scoped UI (`/portal`) where customers register, request services, and track delivery. |
