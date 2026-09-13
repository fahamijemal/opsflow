# Timeline & Milestones

**Status:** draft (SRS v1.0 §9–10 — extended for client portal + Module 9)  
**Canonical:** [srs.md](./srs.md#9-timeline--milestones)

## Milestones

| Week | Milestone |
|---|---|
| Week 1 | Architecture finalized. Shared types, auth, and dashboard/portal shells. Data models reviewed. Polymorphic union includes Service / ServiceRequest. Client role + Module 9 ownership assigned. |
| Week 2 | Core CRUD for Modules 1–3, 8; Module 9 catalog + ServiceRequest draft APIs; client register/activate. |
| Week 3 | Cross-module integrations: documents on ServiceRequest, workflow delivery binding, request comments, in-app notification triggers, staff queue + portal My Services. |
| Week 4 | Business Intelligence and Executive Decision Support complete (property/client/workflow KPIs; ServiceRequest KPIs Should). |
| Week 5 | Testing, bug fixing, UI polish, documentation. Should/Could features may be deferred per Section 2.5 if schedule is tight. |
| Week 6 | Deployment to staging, final QA pass, live demo (staff ops + client portal service request journey). |

## Deliverables Checklist

- Working, deployed staging environment accessible via a shared URL.
- All modules (1–9) functionally complete per their acceptance criteria (or deferred items documented).
- Shared authentication and RBAC including role `client`.
- README with setup instructions in the repo root.
- Short (5–10 min) recorded or live demo per module (Module 9 + portal journey required for CEO), presented in Week 6.
- Final written retrospective: what worked, what was hard, what the team would do differently.
- Per-module sign-off table ([sign-off.md](./sign-off.md)) completed before implementation of draft portal/service specs begins.
