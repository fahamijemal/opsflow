# OPSFLOW
## Institutional Operations Platform
### Software Requirements Specification (SRS) — v1.0
GoldenAge Technology PLC — Internship Program

| Field | Value |
|---|---|
| Prepared by | Abdulgeni Abdulaziz — Internship Coordinator |
| Document version | 1.0 — full rebuild with embedded architecture, data-flow, sequence, and ER diagrams, plus UI wireframes |
| Previous versions | 1.1 (final team assignment) · 2.0 (requirements-engineering review, text-only diagrams) · 3.0 (draft label retired; content adopted as v1.0) |
| Status | Draft — pending per-module owner sign-off (see [sign-off.md](./sign-off.md)) |
| Team size | 7 interns across 8 functional modules |
| Primary stack | Next.js · TypeScript · TanStack · NestJS · PostgreSQL |

---

## Table of Contents

1. [Introduction](#1-introduction)
2. [Overall Description](#2-overall-description)
3. [System Architecture](#3-system-architecture)
4. [Specific Requirements — Modules](#4-specific-requirements--modules)
5. [Cross-Module Integration Requirements](#5-cross-module-integration-requirements)
6. [Non-Functional Requirements](#6-non-functional-requirements)
7. [Coding Standards & Git Workflow](#7-coding-standards--git-workflow)
8. [Testing Requirements](#8-testing-requirements)
9. [Timeline & Milestones](#9-timeline--milestones)
10. [Deliverables Checklist](#10-deliverables-checklist)
11. [Review & Sign-off](#11-review--sign-off)
12. [Glossary](#12-glossary)

Module-level detail also lives in `specs/01-property/` … `specs/08-access/` READMEs. Supporting contracts: [architecture.md](./architecture.md), [domain-model.md](./domain-model.md), [data-model.md](./data-model.md), [api-conventions.md](./api-conventions.md), [integration.md](./integration.md), [nfr.md](./nfr.md), [coding-standards.md](./coding-standards.md), [testing.md](./testing.md), [timeline.md](./timeline.md), [glossary.md](./glossary.md).

---

## 1. Introduction

### 1.1 Purpose

This document is the single source of truth for what must be built, how it must be structured, and how success will be measured for OpsFlow. Every intern is expected to read the sections relevant to their module in full before writing any code. This version (3.0) rebuilds the SRS to close gaps identified during a structured requirements review: missing feature prioritization, missing data-flow and sequence diagrams, untestable requirement language, and an incomplete review/sign-off trail.

### 1.2 Methodology

This SRS was produced and is maintained using a four-stage requirements-engineering process, applied in order and revisited whenever scope changes:

| Stage | What it means for OpsFlow | Where it shows up in this document |
|---|---|---|
| 1. Gather & analyze | Separate must-have functionality from nice-to-have polish for every module; ground each module in the goals and constraints of its actual users (Admin / Manager / Staff). | Section 2.2 (User Classes), Section 2.5 (Feature Priority), every module's 4.x.1 Core Features table |
| 2. Structure the document | Introduction → Overall Description → Specific Requirements → Non-Functional Requirements, so any reader can find scope, constraints, or a single functional rule without reading the whole document. | Sections 1–6 |
| 3. Write clear, testable rules | Every acceptance criterion is an exact, active sentence with a concrete, checkable condition — no "fast," no "user-friendly," no undefined variables. | Every module's 4.x.5 Acceptance Criteria, Section 6 (NFRs) |
| 4. Add visual models | Data flow diagram, sequence diagram, ER diagram, and system architecture diagram, plus low-fidelity wireframes for the three highest-risk shared screens. | Section 3.4–3.8 |
| 5. Review & approve | Draft circulated to all seven module owners for section-level sign-off before Week 2 implementation begins, not a single coordinator approval. | Section 11 (Review & Sign-off) |

### 1.3 Scope

OpsFlow is a unified operations platform for a **technology/service firm** (e.g. GoldenAge Technology PLC) that delivers software and IT services to its customers while also managing institutional properties. It consolidates property management, client relationships, a **service catalog and service requests**, document handling, workflow-driven delivery, analytics, real-time collaboration, executive decision support, and user access management — including a **client portal** so external customers can register, request services, and track delivery.

OpsFlow is **not** a third-party software marketplace or multi-vendor SaaS storefront. The firm using OpsFlow is the service provider; clients are that firm’s customers.

Rather than disconnected mini-projects, OpsFlow is architected as one monorepo application with nine feature modules sharing a common design system, authentication layer, and database schema. Each team member owns one or more modules end-to-end — from data model through UI — while adhering to shared architectural standards so all modules integrate seamlessly into a single working product by the end of the internship.

#### 1.3.1 In Scope

- Nine functional modules as detailed in Section 4 (Modules 1–8 plus Module 9 Service Catalog & Requests).
- Shared authentication and role-based access control (RBAC), including role **Client** for the customer portal.
- Client self-registration, service catalog browse, service request intake, delivery workflows, and in-app notifications.
- A unified dashboard shell (staff) and portal shell (clients).
- REST API layer built with NestJS, backed by a single shared PostgreSQL database.
- Responsive web interface (desktop-first, tablet-usable).
- Deployment to a staging environment accessible by the CEO for review.

#### 1.3.2 Out of Scope (for this internship cycle)

- Native mobile applications (iOS/Android).
- Multi-tenant SaaS billing / payments / Stripe invoicing (OpsFlow is built for the firm’s own operations, not resale billing, in this phase).
- Third-party marketplace of external vendors.
- Estimate/quotation as a stored financial artifact; post-completion client ratings; private staff-only request notes; automated SLA escalation/reassignment (visibility and in-app notify only).
- Email notification channel (in-app only in v1); offline-first functionality.
- Full BPMN / branching visual workflow designer.

### 1.4 Objectives

- Deliver a working, deployed, multi-module operations platform by the end of the internship period.
- Give every intern hands-on experience with GoldenAge's real production stack: Next.js, TypeScript, TanStack, NestJS, and PostgreSQL.
- Practice architecture-first engineering — designing before implementing, matching GoldenAge's own engineering culture.
- Produce a genuinely reusable internal tool: OpsFlow should be usable by GoldenAge itself after the internship for real institutional operations.
- Build a portfolio-grade collaborative project every intern can reference in future job applications.

### 1.5 Intended Audience

| Audience | How they use this document |
|---|---|
| 7 interns (module owners) | Full functional spec for their owned module(s); read-only reference for others' data models they integrate with. |
| Internship coordinator | Source of truth for scope decisions, PR review, and sign-off tracking. |
| GoldenAge CEO / executive reviewer | Section 1 (Introduction) and Section 4.7 (Executive Decision Support) for the Week 6 demo review. |
| Future GoldenAge engineers (post-internship) | Sections 2–3 and Glossary as onboarding reference if OpsFlow is adopted internally. |

---

## 2. Overall Description

### 2.1 Product Perspective

OpsFlow is a new, self-contained system for the firm’s internal team **and** its external customers (client portal). It is not a replacement for or integration with any existing GoldenAge software. It is built as a single Turborepo monorepo (frontend, backend, and shared packages) backed by one PostgreSQL database, deployed to a shared staging environment.

**Canonical delivery chain:** `Client` → `Service` (catalog) → `ServiceRequest` (engagement) → `WorkflowInstance` (delivery) → completed. Properties remain a separate business domain.

### 2.2 User Classes and Characteristics

Consolidated from role definitions previously scattered across each module's Access & Permissions section.

| Role | Typical goals | Typical tasks | Technical proficiency assumed |
|---|---|---|---|
| Admin | Full operational and system control; ultimate accountability for data integrity and access. | Create/edit/delete records across all modules; assign roles; manage service catalog and templates; approve escalations. | Comfortable with dashboards and admin panels; no coding required. |
| Manager | Run day-to-day operations for properties, clients, and service delivery; keep workflows moving. | Create/edit properties and clients; advance workflow stages; manage service requests; view analytics. | Comfortable with business software (spreadsheets, CRMs). |
| Staff | Execute assigned delivery and ops tasks; stay informed without needing full edit access. | Work assigned service requests; advance assigned stages; log client contacts; view/download documents. | Basic computer literacy. |
| Client (portal) | Request and track software/IT services from the firm; keep their profile current. | Self-register; browse published services; submit service requests; comment on own requests; advance client-assigned workflow stages; upload documents on own requests. | Basic web literacy; self-explanatory portal UI. |
| Executive / CEO (Admin-tier) | Get a single-screen view of organizational health without digging through operational modules. | Review executive summary; flag stalled items; log decisions. | Non-technical; UI must be self-explanatory with no training. |

### 2.3 Operating Environment

| Layer | Technology | Notes |
|---|---|---|
| Frontend framework | Next.js 15 (App Router) | TypeScript strict mode, no JavaScript files |
| Data fetching / cache | TanStack Query | All server state goes through Query — no manual useEffect fetching |
| Tables / grids | TanStack Table | Used for every data-grid view across all 8 modules |
| Routing (if needed beyond App Router) | TanStack Router | Used only where App Router alone is insufficient |
| Forms | TanStack Form or React Hook Form + Zod | Zod schemas shared between frontend and backend validation |
| Styling | Tailwind CSS | No inline styles, no CSS-in-JS libraries |
| Backend framework | NestJS | Modular architecture — one Nest module per OpsFlow module |
| ORM | Prisma | Single shared schema.prisma file, one migration history |
| Database | PostgreSQL | One shared database, one schema per environment |
| Authentication | NextAuth.js (frontend) + JWT (backend) | Shared across all modules — built once, reused everywhere |
| Real-time layer | WebSockets (Socket.IO) or Server-Sent Events | Required specifically for Module 6 |
| CI/CD | GitHub Actions | Lint + typecheck + test on every pull request |
| Deployment | Vercel (frontend) + Railway or Render (backend + DB) | Staging environment shared by all modules |
| Monorepo tooling | Turborepo | Shared UI components and types live in packages/ |

### 2.4 Design and Implementation Constraints

- All eight modules must use the exact stack above. No intern may introduce an alternative library for a role already covered by this stack (e.g. no Redux, no Bootstrap, no Axios wrapper libraries) without written approval from the coordinator.
- OpsFlow is a single Turborepo monorepo — this is not optional. Eight separate repos would make integration impossible in the time available.
- A single persistent dashboard shell (sidebar navigation + top bar + auth-protected shell) wraps all eight modules, built once by the coordinator or a designated lead. No module may build its own separate layout or navigation system.
- Module 8 (User & Access Management) must be built first among all modules — every other module's backend checks its permission matrix before allowing any create, update, or delete action. No module ships its own separate authentication logic.

### 2.5 Feature Priority Legend

Applied consistently to every module's Core Features table in Section 4. Introduced in this version to resolve the absence of any must-have/nice-to-have distinction in the prior SRS.

| Tier | Definition | Consequence if the Week 5 schedule slips |
|---|---|---|
| Must | Required for the module's acceptance criteria to pass; blocks other modules' integrations. | Cannot be cut under any circumstance. |
| Should | Expected in a production-quality internal tool but does not block another module's integration. | May be deferred to a documented post-Week-6 backlog with coordinator sign-off. |
| Could | Improves usability or polish; independent of other modules. | Cut first if time is short — no sign-off required. |

### 2.6 Assumptions and Dependencies

- All interns have working knowledge of TypeScript before Week 1; ramp-up on Next.js/NestJS specifics happens during Week 1 architecture sync, not before.
- Staging infrastructure (Vercel + Railway/Render project) is provisioned by the coordinator before Week 1 begins.
- Module 7 (Executive Decision Support) cannot be completed until Modules 1, 2, 4, and 5 are functionally complete — this dependency is fixed in the Week 4 milestone (Section 10).

---

## 3. System Architecture

See [architecture.md](./architecture.md) for diagrams, monorepo layout, polymorphic convention. Visual UI spec: [design-system.md](./design-system.md) (Figma-derived; supersedes low-fidelity wireframes).

### 3.1 Monorepo Structure

```text
opsflow/
  apps/
    web/            # Next.js frontend (all 8 modules render here)
    api/            # NestJS backend (all 8 modules as Nest modules)
  packages/
    ui/             # Shared component library (buttons, tables, modals)
    types/          # Shared TypeScript types & Zod schemas
    config/         # Shared ESLint, TSConfig, Tailwind config, permission-matrix.json
  prisma/
    schema.prisma   # ONE shared schema — every module adds its own models here
  turbo.json
  package.json
```

### 3.2 Module Boundaries

Each intern works inside their own feature folder on both frontend and backend, but all eight share the same authentication context, design system, and database. Example for the Property Management module:

- Frontend: `apps/web/app/(dashboard)/properties/`
- Backend: `apps/api/src/properties/` (a self-contained NestJS module: controller, service, DTOs)
- Database: PropertyManagement-related models added to the shared `prisma/schema.prisma` under a clearly commented section

### 3.3 Polymorphic Association Convention (new in v1.0)

The v1.1 SRS used `linkedEntityType` / `linkedEntityId` pairs on Document, WorkflowInstance, Comment, and ExecutiveNote without defining the convention, creating a risk that each module owner would encode it differently. This version fixes the convention explicitly:

- `linkedEntityType` is a shared TypeScript string-literal union defined once in `packages/types/` (`"Property" | "Client" | "Document" | "WorkflowInstance" | "Service" | "ServiceRequest"`), not a free-text string in any individual module.
- `linkedEntityId` is always the target row's UUID; no module may substitute a composite or human-readable key.
- Every backend module that writes a polymorphic reference must validate `linkedEntityType` against the shared enum before insert — this is a Must-priority requirement for Modules 3, 4, 6, and 7.

### 3.4–3.8 Visual Models

Layered architecture, data flow, workflow stage-transition sequence, ER model, and UI design system are documented in [architecture.md](./architecture.md) and [design-system.md](./design-system.md).

---

## 4. Specific Requirements — Modules

Each module's complete specification lives in its README:

| # | Module | Spec |
|---|---|---|
| 1 | Property Management | [specs/01-property/README.md](../01-property/README.md) |
| 2 | Customer / Client Management | [specs/02-customer/README.md](../02-customer/README.md) |
| 3 | Document Management | [specs/03-document/README.md](../03-document/README.md) |
| 4 | Workflow Automation | [specs/04-workflow/README.md](../04-workflow/README.md) |
| 5 | Business Intelligence | [specs/05-bi/README.md](../05-bi/README.md) |
| 6 | Real-Time Collaboration | [specs/06-collaboration/README.md](../06-collaboration/README.md) |
| 7 | Executive Decision Support | [specs/07-executive/README.md](../07-executive/README.md) |
| 8 | User & Access Management | [specs/08-access/README.md](../08-access/README.md) |
| 9 | Service Catalog & Requests | [specs/09-service/README.md](../09-service/README.md) |

### 4.0 Team Structure & Module Ownership

| # | Module | Owner |
|---|---|---|
| 1 | Property Management | Abdulgeni Abdulaziz |
| 2 | Customer / Client Management | Hamid Abdureshid |
| 3 | Document Management | Fahami Jemal Harun |
| 4 | Workflow Automation | Kalid Jemal |
| 5 | Business Intelligence | Faysel Nessro |
| 6 | Real-Time Collaboration | Abubeker Assefa |
| 7 | Executive Decision Support | Abdulgeni Abdulaziz |
| 8 | User & Access Management | Kalid Abdulkerim Behre |
| 9 | Service Catalog & Requests | TBD — coordinator assign |

> **Note:** Section 4.0's ownership table lists Module 4 (Workflow Automation) as owned by Kalid Abdulkerim Behre and Module 8 (User & Access Management) as owned by Kalid Jemal. The individual module headers in Section 4 (4.4 and 4.8) reverse this attribution — see [04-workflow/README.md](../04-workflow/README.md) and [08-access/README.md](../08-access/README.md), reproduced exactly as they appear in the source document.

---

## 5. Cross-Module Integration Requirements

See [integration.md](./integration.md).

---

## 6. Non-Functional Requirements

See [nfr.md](./nfr.md).

---

## 7. Coding Standards & Git Workflow

See [coding-standards.md](./coding-standards.md).

---

## 8. Testing Requirements

See [testing.md](./testing.md).

---

## 9. Timeline & Milestones

See [timeline.md](./timeline.md).

---

## 10. Deliverables Checklist

See [timeline.md](./timeline.md#deliverables-checklist).

---

## 11. Review & Sign-off

See [sign-off.md](./sign-off.md).

---

## 12. Glossary

See [glossary.md](./glossary.md).

---

*End of Document — OpsFlow SRS v1.0*
