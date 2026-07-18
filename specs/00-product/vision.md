# OpsFlow — Product Vision

**Status:** draft (SRS v1.0)  
**Canonical:** [srs.md](./srs.md)  
**Prepared by:** Abdulgeni Abdulaziz — Internship Coordinator

## What it is

OpsFlow is a **unified institutional operations platform** for GoldenAge Technology PLC: one cohesive application consolidating property management, client relationships, document handling, workflow automation, analytics, real-time collaboration, executive decision support, and user access management.

Built collaboratively by seven interns as a single Turborepo monorepo — not eight disconnected mini-projects.

## Who it is for

| Role | Primary use |
|------|-------------|
| Admin | Full operational and system control across all modules |
| Manager | Day-to-day property/client operations, workflows, documents, analytics |
| Staff | Task execution, contact logs, read-only access to core records |
| Executive / CEO | Single-screen organizational health view (Module 7) |

## Core modules (8)

1. Property Management — Abdulgeni Abdulaziz  
2. Customer / Client Management — Hamid Abdureshid  
3. Document Management — Fahami Jemal Harun  
4. Workflow Automation — Kalid Jemal  
5. Business Intelligence — Faysel Nessro  
6. Real-Time Collaboration — Abubeker Assefa  
7. Executive Decision Support — Abdulgeni Abdulaziz  
8. User & Access Management — Kalid Abdulkerim Behre  

## Principles

- **Specs before code** — [srs.md](./srs.md) and module READMEs are the source of truth.
- **Module 8 first** — permission matrix gates every other module's write operations.
- **Shared polymorphic links** — Documents, workflows, comments, and executive notes use one convention ([architecture.md](./architecture.md)).
- **Operational truth upstream** — BI and Executive consume; they do not redefine source data.
- **Testable acceptance criteria** — every Must feature has a concrete pass/fail condition.

## In scope (internship cycle)

- Eight modules, shared auth/RBAC, unified dashboard shell, NestJS REST API, PostgreSQL, staging deployment for CEO review.

## Out of scope (internship cycle)

- Native mobile apps
- Multi-tenant SaaS billing (internal GoldenAge use only)
- Offline-first functionality
- Third-party marketplace integrations beyond per-module explicit lists

## Success

- All eight modules functionally complete per acceptance criteria
- Cross-module integrations work (documents linked, workflows attached, comments everywhere)
- Deployed staging environment with Week 6 CEO demo
- Per-module sign-off completed ([sign-off.md](./sign-off.md))
