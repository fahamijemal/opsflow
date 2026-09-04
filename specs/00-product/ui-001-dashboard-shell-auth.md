# Feature: Dashboard shell, design tokens & auth screens

| Field | Value |
|-------|-------|
| Module | Cross-cutting (00-product) |
| Owner | All module owners (shell); Module 8 (auth screens) |
| Status | implemented |
| Spec ID | ui-001 |
| Priority | Must |

## Goal

Deliver the shared OpsFlow **Management Suite** chrome and unauthenticated auth flows so every module page matches the approved Figma design.

## Out of scope

- Module-specific list/detail content (owned by module specs; layout IDs in [design-system.md](./design-system.md))
- Executive Enterprise dashboard (`DS-EXEC-ENTERPRISE`)
- Forgot-password email flow — implemented in [access-011](../08-access/access-011-forgot-password.md)
- `packages/ui` package split (may live under `apps/web/src/components/` initially)

## Actors & permissions

| Actor | Can |
|-------|-----|
| Unauthenticated | View `/login`, `/activate` |
| Authenticated | View shell; nav items filtered by permission codes from JWT |
| Admin | See Users nav item |

## Design reference

Canonical: [design-system.md](./design-system.md) — §2 tokens, §4 shell, §5.1 auth, §5.2 dashboard home.

## API / UI contract

### Routes

| Route | Screen ID | Layout |
|-------|-----------|--------|
| `/login` | DS-AUTH-SIGNIN | Auth layout (no sidebar) |
| `/activate` | DS-AUTH-ACTIVATE | Auth layout |
| `/dashboard` | DS-DASH-HOME | AppShell |
| All module routes | per design-system §5 | AppShell |

### AppShell

- Implement `(dashboard)/layout.tsx` wrapping children with sidebar + top utility bar + content area per design-system §4.
- Top bar: Help, notification bell (collab-003), Profile → `/profile`.
- Read permissions from session; hide nav links when user lacks required permission code.
- Sign Out calls NextAuth `signOut({ callbackUrl: '/login' })`.
- Page titles use `font-display` (serif) per design-system §2.2.

### Nav permission map

| Nav label | Route | Required permission |
|-----------|-------|---------------------|
| Dashboard | `/dashboard` | any authenticated |
| Properties | `/properties` | `properties:read` |
| Clients | `/clients` | `clients:read` |
| Documents | `/documents` | `documents:read` |
| Workflows | `/workflows` | `workflows:read` |
| Users | `/admin/users` | `users:read` |
| Analytics | `/analytics` | `analytics:read` |
| Executive | `/executive` | `executive:read` |

### Tailwind tokens

Add `opsflow.*` colors from design-system §2.1 to `tailwind.config.ts`.

### Shared components

Extract from design-system §3 into `apps/web/src/components/` (or `packages/ui/`):

`AppShell`, `PageHeader`, `DataTable`, `FilterBar`, `StatusBadge`, `AvatarInitials`, `KpiCard`, `Breadcrumb`, `TabGroup`, `CommentBox`, `StageStepper`.

## Acceptance criteria

1. Sign-in page matches `DS-AUTH-SIGNIN` layout, copy, and colors; successful login redirects to `/dashboard`.
2. Activation page matches `DS-AUTH-ACTIVATE`; shows read-only name/email/role; password validation ≥8 chars; mismatch shows inline error.
3. Authenticated pages show dark sidebar with gold active state; inactive items gray; top bar shows Help, bell, Profile.
4. Staff user does not see Users, Executive nav items; Admin sees all granted items.
5. `/dashboard` renders module quick links for at least Properties, Clients, Documents, Workflows when permitted.
6. All colors use Tailwind `opsflow-*` tokens — no raw `#C5A059` in feature pages.
7. Page H1 uses display serif; body/UI uses sans.
8. Visual check against PNG assets in `opsflow design/` passes coordinator review.

## Dependencies

- access-001 (auth API), access-002 (permission matrix)
- [design-system.md](./design-system.md)

## Open questions

- None.
