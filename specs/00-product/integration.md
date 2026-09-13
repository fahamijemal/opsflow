# Cross-Module Integration Requirements

**Status:** draft (SRS v1.0 §5 — extended for client portal + Module 9)  
**Canonical:** [srs.md](./srs.md#5-cross-module-integration-requirements)

OpsFlow only succeeds if modules genuinely connect. The following integration points are mandatory:

- Documents (Module 3) must be linkable to Properties, Clients, Workflow instances, Services, and **ServiceRequests** via the shared polymorphic reference pattern in [architecture.md](./architecture.md#polymorphic-association-convention).
- Workflow instances (Module 4) must be attachable to a Client, Property, Document, Service, or **ServiceRequest**; delivery for software/IT work prefers **ServiceRequest**. Instances appear on that record's detail page (and on portal My Services for the owning client).
- On ServiceRequest create, Module 9 starts (or links) a WorkflowInstance using the Service’s `defaultWorkflowTemplateId` when set ([service-003](../09-service/service-003-service-request-crud.md), [workflow-007](../04-workflow/workflow-007-request-binding.md)).
- Comments (Module 6 polymorphic `Comment`) and **RequestComment** (Module 9) are distinct: RequestComment is the client-visible request thread; stage-advance comments remain on WorkflowTransition.
- Notifications (Module 6) must support triggers for workflow stage change, new RequestComment, and SLA `dueSoon`/`breached` ([collab-005](../06-collaboration/collab-005-request-workflow-triggers.md)) — **in-app only** in v1.
- Business Intelligence (Module 5) reads directly from the shared database — no manual data duplication. ServiceRequest KPIs are Should / later.
- Executive Decision Support (Module 7) depends on Modules 1, 2, 4, and 5 being functionally complete before it can be finished; Module 9 flags may follow later.
- User & Access Management (Module 8) must be built first among all modules — every other module's backend checks its permission matrix. Portal role `client` is scoped to own Client / ServiceRequests ([access-012](../08-access/access-012-client-role-permissions.md)).
- `User.clientId` links portal identity to Module 2 Client records (1:1 in v1).

Shared TypeScript types and Zod schemas for entities referenced across modules (User, Client, Property, Document, WorkflowInstance, Service, ServiceRequest) live in `packages/types/` and are reviewed by the coordinator before merging.
