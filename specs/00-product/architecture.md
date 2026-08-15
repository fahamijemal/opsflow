# OpsFlow — Architecture

**Status:** draft (SRS v1.0 §3)  
**Stack:** Next.js 15 · TypeScript · TanStack (Query, Table) · NestJS · Prisma · PostgreSQL  
**Canonical:** [srs.md](./srs.md)

## Monorepo structure

```text
opsflow/
  apps/
    web/            # Next.js frontend (all 8 modules render here)
    api/            # NestJS backend (all 8 modules as Nest modules)
  packages/
    ui/             # Shared component library (buttons, tables, modals)
    types/          # Shared TypeScript types & Zod schemas
    config/         # ESLint, TSConfig, Tailwind, permission-matrix.json
  prisma/
    schema.prisma   # ONE shared schema — every module adds its own models here
  turbo.json
  package.json
```

> **Repo note:** Early scaffold uses `packages/shared` instead of separate `ui`/`types`/`config` packages. Migrate toward the layout above without changing behavior; update this note when split is complete.

## Module boundaries

Each intern works inside their own feature folder on both frontend and backend, but all eight share the same authentication context, design system, and database.

| Module | Frontend | Backend |
|--------|----------|---------|
| 1 Property | `apps/web/app/(dashboard)/properties/` | `apps/api/src/properties/` |
| 2 Customer | `apps/web/app/(dashboard)/clients/` | `apps/api/src/clients/` |
| 3 Document | `apps/web/app/(dashboard)/documents/` | `apps/api/src/documents/` |
| 4 Workflow | `apps/web/app/(dashboard)/workflows/` | `apps/api/src/workflows/` |
| 5 BI | `apps/web/app/(dashboard)/analytics/` | `apps/api/src/analytics/` |
| 6 Collaboration | (shared components + WS client) | `apps/api/src/collaboration/` |
| 7 Executive | `apps/web/app/(dashboard)/executive/` | `apps/api/src/executive/` |
| 8 Access | `apps/web/app/(dashboard)/admin/` | `apps/api/src/users/` |

## Polymorphic association convention

Defined in SRS v1.0 §3.3. Required for Modules 3, 4, 6, and 7.

- `linkedEntityType`: shared union in `packages/types/` — `"Property" | "Client" | "Document" | "WorkflowInstance"`
- `linkedEntityId`: always UUID of the target row
- Backend must validate `linkedEntityType` against the shared enum before insert

Used on: `Document`, `WorkflowInstance`, `Comment`, `ExecutiveNote`.

## System architecture diagram

*Figure 1 — OpsFlow layered system architecture.*

```mermaid
flowchart TB
  subgraph presentation [Presentation Layer]
    NextJS[Next.js 15 App Router]
    Shell[Shared Dashboard Shell]
    NextJS --> Shell
  end

  subgraph auth [Auth Layer]
    NextAuth[NextAuth.js Login]
    JWT[JWT Issued]
    RBAC[RBAC Gate — Permission Matrix Module 8]
    NextAuth --> JWT --> RBAC
  end

  subgraph application [Application Layer — NestJS Modules]
    M1[1 Property]
    M2[2 Client]
    M3[3 Document]
    M4[4 Workflow]
    M5[5 BI]
    M6[6 Collaboration]
    M7[7 Executive]
    M8[8 User & Access]
  end

  subgraph data [Data Layer]
    PG[(Shared PostgreSQL — Prisma)]
    WS[WebSocket / SSE Gateway]
  end

  Shell --> RBAC
  RBAC --> application
  application --> PG
  M6 --> WS
  WS --> Shell
```

## Data flow diagram

*Figure 2 — Level 1 data flow across all eight modules.*

```mermaid
flowchart LR
  User[Admin / Manager / Staff]
  Auth[NextAuth + JWT + RBAC]
  Router[Module Router]
  Ops[Property / Client / Document / Workflow Data]
  Collab[Comment / Notification Data]
  DB[(Shared PostgreSQL)]
  BI[Module 5 BI Aggregation]
  Exec[Module 7 Executive Aggregation]
  RT[WebSocket / SSE Broadcast]

  User --> Auth
  Auth -->|allow/deny| Router
  Router --> Ops
  Router --> Collab
  Ops --> DB
  Collab --> DB
  DB --> BI
  DB --> Exec
  Collab --> RT
  RT --> User
```

## Sequence diagram — workflow stage transition

*Figure 3 — Workflow stage-advance sequence, from click to real-time push.*

```mermaid
sequenceDiagram
  participant U as User (Manager)
  participant FE as Frontend (Next.js)
  participant WF as Workflow Module
  participant PM as Permission Matrix (Module 8)
  participant DB as PostgreSQL
  participant NS as Notification Service (Module 6)
  participant WS as WebSocket Gateway

  U->>FE: Click Advance Stage
  FE->>WF: POST /workflows/instances/:id/advance
  WF->>PM: Check role + assigned actor
  alt Not authorized
    PM-->>WF: Deny
    WF-->>FE: 403 Forbidden
  else Authorized
    PM-->>WF: Allow
    WF->>DB: Validate transition
    alt Invalid transition
      DB-->>WF: Reject
      WF-->>FE: 400 INVALID_TRANSITION
    else Valid transition
      WF->>DB: Insert WorkflowTransition, update currentStage
      WF->>NS: Emit stage-transition event
      NS->>DB: Insert Notification
      NS->>WS: Broadcast notification
      WF-->>FE: 200 OK + new state
    end
  end
```

## Entity-relationship model

*Figure 4 — Shared PostgreSQL ER (core fields; full attributes in module specs).*

See [domain-model.md](./domain-model.md) and [data-model.md](./data-model.md).

Core entities:

- **USER** → LOGIN_ACTIVITY, EXECUTIVE_NOTE, NOTIFICATION, COMMENT; uploads DOCUMENT
- **PROPERTY**, **CLIENT**, **WORKFLOW_TEMPLATE** → **WORKFLOW_INSTANCE** (linkedEntityType, linkedEntityId, currentStage) → **WORKFLOW_TRANSITION**
- **DOCUMENT** (linkedEntityType, linkedEntityId) → **DOCUMENT_VERSION**
- Polymorphic links connect COMMENT, DOCUMENT, WORKFLOW_INSTANCE to CONTACT_LOG, MAINTENANCE_REQUEST, OCCUPANCY_RECORD

## UI design & wireframes

**Canonical visual spec:** [design-system.md](./design-system.md) — Figma-derived tokens, shared components, and screen IDs (`DS-*`). Source assets: `opsflow design.pdf`, `opsflow design/*.png`.

**Cross-cutting implementation spec:** [ui-001-dashboard-shell-auth.md](./ui-001-dashboard-shell-auth.md) — AppShell, auth pages, Tailwind tokens.

Legacy SRS figure names map to design-system screen IDs:

| Legacy figure | Screen ID | Module |
|---------------|-----------|--------|
| Figure 5 — Property list | `DS-PROP-LIST` | 1 |
| Figure 6 — Workflow instance detail | `DS-WF-DETAIL` | 4 |
| Figure 7 — Executive summary | `DS-EXEC-SUMMARY` | 7 |

Additional approved screens: auth (`DS-AUTH-*`), client/document lists & details, analytics (`DS-ANALYTICS`), user management (`DS-USER-LIST`). Enterprise executive dashboard (`DS-EXEC-ENTERPRISE`) is **out of scope** for v1.0.

## Frontend conventions

- **Next.js App Router** for pages and layouts; module routes under dashboard segment.
- **TanStack Query** for all server state — no manual `useEffect` fetching.
- **TanStack Table** for every data-grid view.
- **TanStack Router:** use only where App Router alone is insufficient.
- **Forms:** TanStack Form or React Hook Form + Zod; schemas shared via `packages/types/`.
- **Styling:** Tailwind CSS only.

## Backend conventions

- One NestJS app with **eight feature modules** + shared auth/guards.
- Controllers expose REST APIs (see [api-conventions.md](./api-conventions.md)).
- Domain logic in services; persistence via Prisma.
- Cross-module: shared DB reads for BI/Executive; events for Module 4 → Module 6 notifications; no hardcoded role logic per module.

## Auth & RBAC

- NextAuth.js (frontend) + JWT (backend).
- Module 8 owns users, roles, and `packages/config/permission-matrix.json`.
- Every module checks the permission matrix server-side before create/update/delete.

## Real-time

- Module 6 owns WebSocket/SSE transport (Socket.IO or SSE).
- Workflow stage transitions emit events consumed by Module 6.
- WebSocket events: `entity:comment:new`, `presence:join`, `presence:leave`.

## BI & Executive

- Module 5 and 7 are primarily read/aggregate consumers.
- No silent writes into operational modules from BI/Executive.

## Build order (SRS v1.0)

1. **Module 8** — User & Access (permission matrix, auth integration)
2. **Modules 1 & 2** — Property + Customer (foundational CRUD)
3. **Module 3** — Document (polymorphic links)
4. **Module 4** — Workflow (+ Module 6 notification integration)
5. **Module 6** — Real-Time Collaboration
6. **Modules 5 & 7** — BI + Executive (Week 4)

## Decisions (locked for v1.0)

| Topic | Choice |
|-------|--------|
| Monorepo | Turborepo + pnpm workspaces |
| ORM | Prisma — single `schema.prisma` |
| Routing | Next.js App Router |
| Auth | NextAuth.js + JWT bearer |
| Roles | Admin, Manager, Staff (+ Executive as Admin-tier) |
| File storage | Local disk (dev); S3-compatible (prod) |
| Deployment | Vercel (web) + Railway/Render (api + DB) |
