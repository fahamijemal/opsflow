# Cross-Module Integration Requirements

**Status:** draft (SRS v1.0 §5)  
**Canonical:** [srs.md](./srs.md#5-cross-module-integration-requirements)

OpsFlow only succeeds if all eight modules genuinely connect to each other. The following integration points are mandatory, not optional:

- Documents (Module 3) must be linkable to Properties (Module 1), Clients (Module 2), and Workflow instances (Module 4) via the shared polymorphic reference pattern defined in [architecture.md](./architecture.md#polymorphic-association-convention).
- Workflow instances (Module 4) must be attachable to any Client or Property record and appear on that record's detail page.
- Comments and notifications (Module 6) must work on entities from every other module without module-specific implementations — build one generic commenting system, not eight.
- Business Intelligence (Module 5) reads directly from the shared database — it must not require manual data duplication from other modules.
- Executive Decision Support (Module 7) is the final integration layer and depends on Modules 1, 2, 4, and 5 being functionally complete before it can be finished.
- User & Access Management (Module 8) must be built first among all modules — every other module's backend checks its permission matrix before allowing any create, update, or delete action. No module ships its own separate authentication logic.

Because of these dependencies, the whole team must agree on shared TypeScript types and Zod schemas for any entity referenced across modules (User, Client, Property, Document, WorkflowInstance) before writing implementation code. These shared types live in `packages/types/` and are reviewed by the coordinator before merging.
