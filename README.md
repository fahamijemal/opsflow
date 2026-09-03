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

**1. Database** — copy env and point at Supabase (same project as production):

```bash
cp apps/api/.env.example apps/api/.env
# Edit apps/api/.env — set [YOUR-PASSWORD] from Supabase → Project Settings → Database
```

Use the **Transaction pooler** (`:6543`, `?pgbouncer=true`) for `DATABASE_URL` and the **Session pooler** (`:5432` on the same pooler host) for `DIRECT_DATABASE_URL`. Avoid `db.*.supabase.co` locally — it is IPv6-only and often unreachable. See [`apps/api/.env.example`](./apps/api/.env.example).

Optional: run `pnpm db:up` and use `localhost:5433` instead (commented block in `.env.example`).

`pnpm db:migrate` uses `prisma migrate deploy` (no shadow DB required). Use `pnpm db:migrate:dev` only when authoring new migrations.

**2. App**

```bash
pnpm install
pnpm db:migrate
pnpm db:seed
pnpm --filter @opsflow/shared build
pnpm --filter @opsflow/api start   # :3001
pnpm --filter @opsflow/web dev     # :3000
```

Default logins after seed (password `devpassword` for all):

| Email | Role |
|-------|------|
| `admin@dev.local` | admin |
| `manager@dev.local` | manager |
| `staff@dev.local` | staff |
| `inactive@dev.local` | inactive (login rejected) |

`pnpm db:seed` clears operational data and reloads demo properties, clients, documents, workflows, notifications, comments, and executive notes for end-to-end testing.

**Document downloads:** set `SEED_API_URL` to your live API (e.g. `https://opsflow-25yw.onrender.com`) before `pnpm db:seed`. The seed then uploads demo files **through that API**, so blobs land in the same storage backend Render uses (`local` or `s3`). Without it, seed writes only to your local `FILE_STORAGE_*` and Render downloads return `FILE_NOT_FOUND`.

### Deploy (Supabase + Render + Vercel)

| Service | Hosts |
|---------|--------|
| [Supabase](https://supabase.com) | PostgreSQL (`DATABASE_URL` + `DIRECT_DATABASE_URL`) |
| [Render](https://render.com) | NestJS API — [`render.yaml`](./render.yaml) |
| [Vercel](https://vercel.com) | Next.js web — root dir `apps/web`, [`apps/web/vercel.json`](./apps/web/vercel.json) |

**1. Supabase** — create a project, then from your machine:

```bash
# apps/api/.env — use pooler URL for DATABASE_URL, direct URL for DIRECT_DATABASE_URL
pnpm db:migrate
pnpm db:seed
```

File uploads: in the dashboard create a **private** Storage bucket named `opsflow-files`, enable **S3 protocol**, and create an access key (`opsflow-api`). Endpoint is `https://<project-ref>.storage.supabase.co/storage/v1/s3`; region is the project region (this project: `eu-west-1`).

**2. Render** — Dashboard → **New → Blueprint** → connect repo → set secrets:

- **Build command:** `pnpm install --frozen-lockfile && pnpm run build:api` (do not use `pnpm run build` — that also builds the Next.js app)
- `DATABASE_URL` — Supabase **Transaction pooler** (`:6543`, `?pgbouncer=true`)
- `DIRECT_DATABASE_URL` — Supabase **direct** (`db.*.supabase.co:5432`)
- `JWT_SECRET` — strong random string (auto-generated by blueprint if you keep `generateValue`)
- `AWS_ACCESS_KEY_ID` / `AWS_SECRET_ACCESS_KEY` — from the Storage S3 access key (bucket/region/endpoint are set in [`render.yaml`](./render.yaml))

**3. Vercel** — import repo, set **Root Directory** to `apps/web`, add:

```env
NEXT_PUBLIC_API_URL=https://<your-render-service>.onrender.com
```

Deploy order: Supabase migrations → Render API → Vercel web (redeploy web after API URL is known).

See [`apps/api/.env.example`](./apps/api/.env.example) and [`apps/web/.env.example`](./apps/web/.env.example) for all variables.

### CI

GitHub Actions runs on every push/PR to `main`: **lint → test → build** (see [`.github/workflows/ci.yml`](./.github/workflows/ci.yml)). Matches SRS §2.3 CI/CD and [`specs/00-product/testing.md`](./specs/00-product/testing.md).

```bash
pnpm lint    # typecheck all packages
pnpm test    # API unit tests + web smoke renders
pnpm build   # shared, config, api, web
```

## Repo status

SDD specs updated to **SRS v1.0**. Foundation and all eight modules are implemented for the approved granular backlogs (access-001–006, property-001–005, customer-001–004, document-001–005, workflow-001–004, collab-001–004, bi-001–004, executive-001–003).
