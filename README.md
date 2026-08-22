# OpsFlow

Institutional operations platform — **eight modules**, one system. Built with **Spec-Driven Development (SDD)**.

**Stack:** Next.js 15 · TypeScript · TanStack (Query, Table) · NestJS · Prisma · PostgreSQL  
**SRS:** [`specs/00-product/srs.md`](./specs/00-product/srs.md) — v1.0 (GoldenAge Technology PLC Internship Program)

## Team workflow

```text
Specify → Plan → Tasks → Implement → Verify
```

1. Read/approve module spec in `specs/0N-*/README.md` (derived from SRS v1.0)
2. Add granular feature specs + plan + tasks from `specs/_templates/`
3. In Cursor: implement only what the spec lists (`@AGENTS.md` `@specs/...`)
4. Verify against acceptance criteria before merging

**Rule:** no spec → no code. Cross-module behavior needs contracts in `specs/00-product/`.

## Spec map

| Path | Purpose |
|------|---------|
| [`AGENTS.md`](./AGENTS.md) | Agent/team constitution |
| [`specs/00-product/srs.md`](./specs/00-product/srs.md) | **Canonical SRS v1.0** |
| [`specs/00-product/design-system.md`](./specs/00-product/design-system.md) | Figma-derived UI tokens, shell, screen IDs (`DS-*`) |
| [`specs/00-product/`](./specs/00-product/) | Architecture, domain, API, NFR, integration, timeline |
| [`specs/01-property/`](./specs/01-property/) … [`specs/08-access/`](./specs/08-access/) | Module ownership + requirements |
| [`specs/_templates/`](./specs/_templates/) | Feature / plan / tasks templates |

## Modules & owners

| # | Module | Owner |
|---|--------|-------|
| 1 | Property Management | Abdulgeni Abdulaziz |
| 2 | Customer / Client Management | Hamid Abdureshid |
| 3 | Document Management | Fahami Jemal Harun |
| 4 | Workflow Automation | Kalid Jemal |
| 5 | Business Intelligence | Faysel Nessro |
| 6 | Real-Time Collaboration | Abubeker Assefa |
| 7 | Executive Decision Support | Abdulgeni Abdulaziz |
| 8 | User & Access Management | Kalid Abdulkerim Behre |

## Build order (SRS v1.0)

1. **Module 8** — User & Access (permission matrix, auth)  
2. **Modules 1 & 2** — Property + Customer  
3. **Module 3** — Document  
4. **Modules 4 & 6** — Workflow + real-time notifications  
5. **Modules 5 & 7** — BI + Executive (Week 4)  

See [`specs/00-product/timeline.md`](./specs/00-product/timeline.md).

## Cursor prompt pattern

```text
Implement tasks 1–3 from @specs/03-document/<feature>-tasks.md
Follow @AGENTS.md and @specs/00-product/srs.md
Do not add endpoints not in the module spec.
```

Then: `Verify against acceptance criteria in @specs/03-document/README.md`

## Monorepo

| Path | Role |
|------|------|
| `apps/api` | NestJS + Prisma |
| `apps/web` | Next.js App Router |
| `packages/shared` | Shared DTOs / types (target: split into `ui`, `types`, `config`) |
| `prisma/schema.prisma` | Single shared schema |

### Local setup

```bash
pnpm install
pnpm db:migrate
pnpm db:seed
pnpm --filter @opsflow/shared build
pnpm --filter @opsflow/api start   # :3001
pnpm --filter @opsflow/web dev     # :3000
```

### CI

GitHub Actions runs on every push/PR to `main`: **lint → test → build** (see [`.github/workflows/ci.yml`](./.github/workflows/ci.yml)). Matches SRS §2.3 CI/CD and [`specs/00-product/testing.md`](./specs/00-product/testing.md).

```bash
pnpm lint    # typecheck all packages
pnpm test    # API unit tests + web smoke renders
pnpm build   # shared, config, api, web
```

## Repo status

SDD specs updated to **SRS v1.0**. Foundation and all eight modules are implemented for the approved granular backlogs (access-001–006, property-001–005, customer-001–004, document-001–005, workflow-001–004, collab-001–004, bi-001–004, executive-001–003).
