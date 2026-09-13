# OpsFlow — Agent Constitution

This repository uses **Spec-Driven Development (SDD)**. Specs under `specs/` are the source of truth. Code implements specs; it does not invent product behavior.

**Canonical SRS:** [`specs/00-product/srs.md`](./specs/00-product/srs.md) — v1.0

## Stack

| Layer | Technology |
|-------|------------|
| Web | Next.js 15 (App Router), TypeScript |
| Client data | TanStack Query, TanStack Table |
| Routing | Next.js App Router (TanStack Router only if App Router insufficient) |
| Forms | TanStack Form or React Hook Form + Zod |
| Styling | Tailwind CSS |
| API | NestJS, TypeScript |
| ORM | Prisma |
| Database | PostgreSQL |
| Auth | NextAuth.js (frontend) + JWT (backend) |
| Real-time | WebSockets (Socket.IO) or SSE (Module 6) |

## Non-negotiables

1. **No spec → no code.** Every feature PR links to an approved spec under `specs/`.
2. **Do not invent APIs, tables, or events** not defined in [`specs/00-product/srs.md`](./specs/00-product/srs.md) or the owning module README.
3. **Module boundaries.** Each of the nine modules owns its domain. Cross-module access goes through published contracts (API / events / shared read models), never by reaching into another module's tables or internals.
4. **Module 8 first.** User & Access Management owns auth/RBAC (including role `client` and `User.clientId`); every other module checks `packages/config/permission-matrix.json` — no hardcoded role logic.
5. **Polymorphic convention.** `linkedEntityType` / `linkedEntityId` use the shared union in `packages/types/` — see [architecture.md](./specs/00-product/architecture.md).
6. **TypeScript strict.** Prefer explicit types at module boundaries; avoid `any`. Acceptance criteria are the definition of done. After implementing, verify against the module spec checklist.

## Module map

| ID | Module | Owner | Spec folder |
|----|--------|-------|-------------|
| 1 | Property Management | Abdulgeni Abdulaziz | `specs/01-property/` |
| 2 | Customer / Client Management | Hamid Abdureshid | `specs/02-customer/` |
| 3 | Document Management | Fahami Jemal Harun | `specs/03-document/` |
| 4 | Workflow Automation | Kalid Jemal | `specs/04-workflow/` |
| 5 | Business Intelligence | Faysel Nessro | `specs/05-bi/` |
| 6 | Real-Time Collaboration | Abubeker Assefa | `specs/06-collaboration/` |
| 7 | Executive Decision Support | Abdulgeni Abdulaziz | `specs/07-executive/` |
| 8 | User & Access Management | Kalid Abdulkerim Behre | `specs/08-access/` |
| 9 | Service Catalog & Requests | TBD — coordinator assign | `specs/09-service/` |

System-wide specs live in `specs/00-product/`.

## Cursor workflow

1. Read `AGENTS.md` and [`specs/00-product/srs.md`](./specs/00-product/srs.md) plus relevant module README.
2. For UI work, read [`specs/00-product/design-system.md`](./specs/00-product/design-system.md) and match the screen ID (`DS-*`) for your route.
3. Implement only from the linked feature spec + tasks file.
4. After each task batch: verify against acceptance criteria in the module README.
5. If the spec is wrong or incomplete: update the spec (and get approval) before changing code.

## Out of scope unless specified

- Native mobile apps
- Multi-tenant SaaS billing / payments (internal firm use in this phase)
- Software marketplace of third-party vendors
- Estimate financial artifacts, post-completion ratings, private staff-only request notes, automated SLA escalation
- Alternative stacks or parallel frameworks
- Admin "god" APIs that bypass module contracts
- BI / Executive **writes** into operational modules without an explicit contract

## Feature lifecycle

`Specify` → `Plan` → `Tasks` → `Implement` → `Verify`

Templates: `specs/_templates/`

## Build order (SRS v1.0 — extended)

1. Module 8 — User & Access (incl. client portal auth)
2. Modules 1 & 2 — Property + Customer 
3. Module 3 — Document 
4. Module 9 — Service catalog + ServiceRequest
5. Module 4 + 6 — Workflow + Collaboration (delivery + notifications)
6. Modules 5 & 7 — BI + Executive 

See [`specs/00-product/timeline.md`](./specs/00-product/timeline.md).
