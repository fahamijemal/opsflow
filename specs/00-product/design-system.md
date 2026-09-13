# OpsFlow — Design System & UI Specification

**Status:** approved (derived from Figma export)  
**Source assets:** `opsflow design.pdf`, `opsflow design/*.png` (repo root)  
**Canonical product:** [srs.md](./srs.md) · [architecture.md](./architecture.md)  
**Implementation:** Tailwind CSS in `apps/web/`; shared primitives in `packages/ui/` (or `apps/web/src/components/ui/` until package split)

---

## 1. Purpose

This document is the **visual and layout source of truth** for OpsFlow v1.0. Module feature specs reference screen IDs here (e.g. `DS-PROP-LIST`) instead of duplicating layout detail. Backend/API behavior remains in module specs; this file owns **shell, tokens, components, routes, and pixel-level layout contracts**.

---

## 2. Design tokens

Extracted from Figma export (`1280px` artboards, desktop-first).

### 2.1 Color

| Token | Hex | Usage |
|-------|-----|--------|
| `--color-sidebar-bg` | `#1A1A1A` | Left navigation background |
| `--color-sidebar-text` | `#A0A0A0` | Inactive nav labels |
| `--color-sidebar-text-active` | `#FFFFFF` | Active nav label |
| `--color-sidebar-accent` | `#C5A059` | Active nav indicator, primary CTA, focus ring |
| `--color-sidebar-accent-hover` | `#B8924F` | Primary button hover |
| `--color-page-bg` | `#F9F9F9` | Main content canvas |
| `--color-auth-bg` | `#FAF9F6` | Sign-in / activation full-page background |
| `--color-surface` | `#FFFFFF` | Cards, tables, modals |
| `--color-border` | `#E5E5E5` | Table rows, inputs, dividers |
| `--color-text-primary` | `#1A1A1A` | Headings, table body |
| `--color-text-secondary` | `#6B7280` | Subtitles, metadata |
| `--color-text-muted` | `#9CA3AF` | Placeholders, timestamps |
| `--color-btn-primary-bg` | `#1A1A1A` | Auth primary button (Sign in, Activate) |
| `--color-btn-primary-text` | `#FFFFFF` | Auth primary button label |
| `--color-danger` | `#DC2626` | Reject workflow, destructive actions |
| `--color-success` | `#16A34A` | Active / Completed status badges |
| `--color-warning` | `#D97706` | Attention / SLA warning badges |
| `--color-info` | `#2563EB` | Lead / Pending badges |

Map tokens in `apps/web/tailwind.config.ts` under `theme.extend.colors.opsflow`.

### 2.2 Typography

| Token | Size / weight | Usage |
|-------|---------------|--------|
| `font-sans` | Inter or system-ui stack | Body, nav, tables, forms |
| `font-display` | Source Serif 4 / Libre Baskerville / Georgia stack | Page H1 only (Figma uses serif titles) |
| `text-brand` | 24px / 700 sans | “OpsFlow” wordmark in sidebar |
| `text-brand-sub` | 12px / 500 / tracking-wide | “Management Suite” subtitle |
| `text-page-title` | 32px / 600 `font-display` | Page H1 (Properties, Clients, …) |
| `text-page-subtitle` | 14px / 400 sans | Page description under H1 |
| `text-section-title` | 16px / 600 sans | Card/section headers |
| `text-table-header` | 12px / 600 / uppercase / tracking-wide | Table column headers |
| `text-body` | 14px / 400 | Default body |
| `text-caption` | 12px / 400 | Timestamps, footnotes |

### 2.3 Spacing & layout

| Token | Value | Usage |
|-------|-------|--------|
| `--sidebar-width` | `240px` | Fixed left nav |
| `--content-max-width` | `none` (fluid) | Main area fills remainder |
| `--page-padding` | `32px` | Content inset |
| `--card-radius` | `8px` | Cards, inputs, modals |
| `--card-padding` | `24px` | Standard card inner padding |
| `--table-row-height` | `56px` | Data grid rows |

### 2.4 Elevation

- Cards and tables: `shadow-sm` + `border border-opsflow-border`
- Modals/drawers: `shadow-lg`
- Sidebar: no shadow; flat dark panel

---

## 3. Shared components

Implement once; reuse across all modules.

| Component | Spec |
|-----------|------|
| `AppShell` | Sidebar + top profile strip + `{children}` content area. See §4. |
| `PageHeader` | `title`, optional `subtitle`, optional `actions` slot (right-aligned primary button). |
| `DataTable` | TanStack Table wrapper: white surface, uppercase headers, row hover, footer pagination. |
| `FilterBar` | Horizontal row: search input (icon left), select filters, optional date range. |
| `StatusBadge` | Pill badge; maps entity status → color (§5.3). |
| `AvatarInitials` | 32px circle, initials from name, muted background. |
| `KpiCard` | Label (uppercase muted), large number, optional delta/subtext. |
| `EmptyState` | Icon + message + optional CTA when table has zero rows. |
| `Breadcrumb` | `Module / Record name` on detail pages. |
| `TabGroup` | Underline tabs (Contact Log / Activity Stream, Comments / Audit Trail). |
| `CommentBox` | Textarea + “Post” / “Post Note” primary button. |
| `StageStepper` | Horizontal pipeline with completed/current/future stage styling. |
| `VersionList` | Vertical timeline; current version shows `CURRENT` gold badge. |
| `ActivityFeed` | Reverse-chronological list with actor, action, relative time. |
| `LinkedEntityCard` | Compact card for linked client/document/property with chevron or action. |
| `PermissionMatrixGrid` | Read-only or admin-editable grid: modules × roles. |

---

## 4. Dashboard shell (`DS-SHELL`)

**Screens:** all authenticated routes except auth pages.  
**Reference:** every PNG except Sign In and Account Activation.

### 4.1 Sidebar (left, 240px)

```
┌─────────────────────┐
│ [∞] OpsFlow         │  gold mark + wordmark
│     Management Suite│
├─────────────────────┤
│ ● Dashboard         │  → /dashboard
│   Properties        │  → /properties
│   Clients           │  → /clients
│   Services          │  → /services           (services:read)
│   Service Requests  │  → /service-requests   (service-requests:read)
│   Documents         │  → /documents
│   Workflows         │  → /workflows
│   Users             │  → /admin/users  (users:read)
│   Analytics         │  → /analytics    (analytics:read; Figma label “Reports”)
│   Executive         │  → /executive    (executive:read)
├─────────────────────┤
│   Settings          │  → /profile (v1; full settings later)
│   Sign Out          │  → NextAuth signOut
└─────────────────────┘
```

- Active item: gold tint background + gold label (Figma); optional 3px gold left border.
- Inactive: gray label, no fill.
- Nav visibility gated by permission matrix (Module 8); do not hardcode role names in components — use permission codes.

**Note:** Figma “Reports” → **Analytics** (`/analytics`). Figma may show duplicate Workflows; implement once. Do not add `/reports` unless a future spec requires it.

### 4.2 Top utility bar

Full width of the content column (right of sidebar), light surface:

| Control | Behavior |
|---------|----------|
| Help (`?`) | Opens Support placeholder (mailto or static help) |
| Notification bell | Unread badge + dropdown — collab-003 |
| Profile (avatar + “Profile”) | Links to `/profile` (access-004) |

### 4.3 Content area

- Background `#F9F9F9` (or warm off-white matching Figma), padding `32px`.
- Page header: serif H1 + primary action top-right (gold filled: “Add property”, “Add client”, “Upload document”, “Add user”).

---

## 5. Screen catalog

Each screen has an ID for cross-referencing in module specs.

### 5.1 Auth (Module 8)

#### `DS-AUTH-SIGNIN`

**Route:** `/login`  
**Reference:** `OpsFlow Sign In.png`

| Element | Specification |
|---------|---------------|
| Layout | Centered card (~400px) on `#FAF9F6` full viewport |
| Brand | OpsFlow + Management Suite centered above card |
| Fields | Email Address, Password (masked) |
| Links | “Forgot password?” below password → `/login/forgot` ([access-011](../08-access/access-011-forgot-password.md)) |
| Primary | Full-width dark button “Sign in” |
| Footer | “Create a client account” → `/register` ([access-013](../08-access/access-013-client-self-register.md)); staff may still be invited by admin |
| Errors | Inline under form; failed login does not clear email |

#### `DS-AUTH-REGISTER`

**Route:** `/register`  
**Spec link:** access-013

| Element | Specification |
|---------|---------------|
| Layout | Same centered card pattern as sign-in |
| Fields | Name, Email, Password, Confirm password; optional Phone, Company |
| Primary | “Create account” → activation instructions |
| Footer | Link back to `/login` |

#### `DS-AUTH-ACTIVATE`

**Route:** `/activate?token=…`  
**Reference:** `OpsFlow Account Activation.png`

| Element | Specification |
|---------|---------------|
| Title | “Welcome to OpsFlow” |
| Subtitle | “Set a password to activate your account” |
| Read-only | Name, Email, Role (assigned by admin at invite) |
| Editable | Password (min 8 chars hint), Confirm password |
| Primary | “Activate account” → JWT session → redirect `/dashboard` (staff) or `/portal` (client) |
| Footer | “© OpsFlow” |

---

### 5.2 Dashboard home

#### `DS-DASH-HOME`

**Route:** `/dashboard`  
**Reference:** No dedicated Figma frame; compose from shell + KPI pattern.

| Element | Specification |
|---------|---------------|
| Purpose | Landing after login; quick links to modules user can access |
| Layout | Grid of module cards (icon, title, short description, link) |
| Optional | Show 4 headline KPIs (same DTO as analytics overview) when `analytics:read` |

---

### 5.3 Module 1 — Property

#### `DS-PROP-LIST`

**Route:** `/properties`  
**Reference:** `OpsFlow Properties List.png`  
**Spec link:** property-002

| Element | Specification |
|---------|---------------|
| Header | Title “Properties”; button “Add property” (gold) |
| Filters | Search “Search properties…”, Status select, Type select |
| Table columns | Name, Address, Type, Status |
| Status badges | Available (green), Occupied (blue), Under Maintenance (warning), Decommissioned (muted) |
| Pagination | Server-driven; show “Showing X to Y of Z entries” + page numbers |
| Row click | Navigate to `/properties/[id]` |

#### `DS-PROP-DETAIL`

**Route:** `/properties/[id]`  
**Reference:** `OpsFlow Property Detail - Alpha Towers.png`  
**Spec link:** property-003, property-004, property-005, collab-001

| Element | Specification |
|---------|---------------|
| Breadcrumb | `Properties / {name}` |
| Header | Title, status badge, actions: Edit, Archive |
| Meta | `{address} \| {type}` single line |
| Section: Maintenance Requests | List top 3; “View All” → expanded list or modal; badges Pending / Completed |
| Section: Recent Activity | Activity feed (status changes, maintenance events) |
| Section: Linked Clients | Cards with name + role (e.g. Tenant); “Add” opens link-client flow |
| Section: Linked Documents | Cards with filename + date; “Upload” routes to documents upload with pre-filled link |
| Section: Notes | CommentBox “Add a note…” / “Post Note” (Module 6) |

---

### 5.4 Module 2 — Customer

#### `DS-CLIENT-LIST`

**Route:** `/clients`  
**Reference:** `OpsFlow Client Directory - Refined.png`  
**Spec link:** customer-002

| Element | Specification |
|---------|---------------|
| Header | Title “Clients”; subtitle “Manage and review your complete client portfolio.”; “Add client” |
| Filters | Search, Status (All / Lead / Active / Inactive / Archived), Type (All / Individual / Organization) |
| Table columns | Name (avatar + name), Type, Email, Phone, Status |
| Pagination | Same pattern as properties |

#### `DS-CLIENT-DETAIL`

**Route:** `/clients/[id]`  
**Reference:** `OpsFlow Client Detail - Sarah Chen.png`  
**Spec link:** customer-003, customer-004, collab-001

| Element | Specification |
|---------|---------------|
| Nav | “← Back to Clients” |
| Header | Display name; org subtitle if organization contact; Edit Profile, status badge, Archive |
| Contact | Email · Phone inline |
| Tabs | **Contact Log** (default), **Activity Stream** |
| Contact Log | Reverse-chron entries: title, body, date · time |
| Activity Stream | System events (record created, document signed, property tour, …) |
| Section: Linked Properties | Property name, unit/detail, type; link to property detail |
| Section: Linked Documents | Filename, status/date |
| Notes | CommentBox “Add a note or update…” / “Post Note” |
| Section: Service Requests | Title, service, status, progress %, slaState; link to request detail (customer-007) |

#### `DS-PORTAL-HOME`

**Route:** `/portal`  
**Spec link:** customer-006

| Element | Specification |
|---------|---------------|
| Shell | Portal nav: My Services, Browse services, Profile; notification bell |
| Hero | Welcome + short firm services message |
| Shortcuts | Cards/links to My Services and catalog |

#### `DS-PORTAL-PROFILE`

**Route:** `/portal/profile`  
**Spec link:** customer-005, customer-006

Self-service client profile: name, phone, address fields, company/job title; email read-only; no role/manager fields.

---

### 5.5 Module 3 — Document

#### `DS-DOC-LIST`

**Route:** `/documents`  
**Reference:** `OpsFlow Document Repository.png`  
**Spec link:** document-001, document-005

| Element | Specification |
|---------|---------------|
| Header | “Documents”; “Upload document” |
| Filters | Search documents… |
| Table columns | Title, Category, Linked To, Uploaded By, Version, Date |
| Categories | Legal, Property, Finance, Compliance, Client (align with API enum) |

#### `DS-DOC-DETAIL`

**Route:** `/documents/[id]`  
**Reference:** `OpsFlow Document Detail - Alpha Towers.png`  
**Spec link:** document-002, document-004, collab-001

| Element | Specification |
|---------|---------------|
| Header | Document title; category badge; linked entity chip (e.g. Alpha Towers) |
| Actions | Edit (metadata), Download |
| Meta | “Uploaded by: {name}” |
| Panel: Version History | List versions desc; current row has gold `CURRENT` badge, file size, change note, timestamp |
| Panel: Activity | Upload/edit events |
| Comments | Thread + CommentBox “Add a comment…” / “Post” |

---

### 5.6 Module 4 — Workflow

#### `DS-WF-DETAIL`

**Route:** `/workflows/[id]` (instance detail)  
**Reference:** `OpsFlow Workflow Detail - Lease Approval.png`  
**Spec link:** workflow-002, workflow-003, collab-001

| Element | Specification |
|---------|---------------|
| Breadcrumb | `Workflow / Documents / {linked context}` (or `Workflows / {title}`) |
| Header | Title e.g. “Lease Approval - Alpha Towers”; sub: `{reference} • Created {date}` |
| Actions | “Reject” (outline danger / red border+text); “Advance Stage” (dark fill `#1A1A1A`, gold label) — visible only to current-stage assignee |
| StageStepper | Full-width card: ordered stages (e.g. Submitted → Manager Review → Finance Review → Approved); completed = gold check; current = gold + hourglass/active icon; future = muted empty circle; connectors gold for completed hops |
| Layout | Two columns under stepper (not tabs): **Audit Trail** (left) · **Comments** (right) |
| Audit Trail | Chronological stage transitions: from → to, actor, date; optional note; system SLA warnings as distinct row style (e.g. “SLA Warning” / System) |
| Comments | Author avatar + name + relative time; body may include `@mention` text; PDF/attachment chips when present |
| CommentBox | “Add a comment…” textarea + “Post” |

**List view (`DS-WF-LIST`):** Not in Figma export; implement table consistent with `DS-PROP-LIST`: columns Reference, Template, Linked Entity, Current Stage, Status, Updated; route `/workflows`. Template admin (create/edit stages) may use a modal or `/workflows/templates` page — not in Figma; keep visual language from §2–3.

---

### 5.7 Module 5 — BI

#### `DS-ANALYTICS`

**Route:** `/analytics`  
**Reference:** `OpsFlow Analytics Dashboard.png`  
**Spec link:** bi-001, bi-002, bi-003, bi-004

| Element | Specification |
|---------|---------------|
| Header | “Analytics” |
| Date filter | Dropdown top-right: Last 30 days (default), Last 90 days, Custom range |
| KPI row | 4 cards: PROPERTIES, ACTIVE CLIENTS, OPEN WORKFLOWS, DOCUMENTS |
| Chart | “Workflow Completion Rate” — Recharts line/area, Y 0–100%, X weekly buckets |
| Export | “Export CSV” button bottom-right of chart card |

Staff with `analytics:read` see KPI row only (no chart, no export) per module README.

---

### 5.8 Module 7 — Executive

#### `DS-EXEC-SUMMARY`

**Route:** `/executive`  
**Reference:** `OpsFlow Executive Summary.png`  
**Spec link:** executive-001, executive-002, executive-003

| Element | Specification |
|---------|---------------|
| Header | “Executive Summary”; subtitle “High-level overview of operational metrics and flagged items.” |
| KPI row | PROPERTIES, ACTIVE CLIENTS, OPEN WORKFLOWS, COMPLETION RATE (%) |
| Flagged Items | List with title, reason subtext, `Attention` warning badge; click selects item |
| Notes panel | “Add a Note” — textarea “Log a decision on the selected item…”; “Save Note” (requires selected flag) |

#### Out of scope — `DS-EXEC-ENTERPRISE`

**Reference:** `OpsFlow Executive Dashboard.png` (Global View, initiatives table, Operations/Financials tabs)

This alternate executive layout is **not in SRS v1.0**. Do not implement until a future executive-004+ spec is approved.

---

### 5.9 Module 8 — Access

#### `DS-USER-LIST`

**Route:** `/admin/users`  
**Reference:** `OpsFlow User Management.png`  
**Spec link:** access-001, access-006

| Element | Specification |
|---------|---------------|
| Header | “Users”; subtitle “Manage team access and permissions across the suite.”; “Add user” |
| Table columns | Name, Department, Role, Status |
| Status | Active (green), Deactivated (muted) |
| Section below | **Permission Matrix** — grid MODULE × {ADMIN, MANAGER, STAFF, CLIENT} with cells View only / Edit only / None |

#### `DS-PROFILE`

**Route:** `/profile`  
**Spec link:** access-004

Self-service form: name, phone, department editable; email and role read-only.

---

### 5.10 Module 9 — Service Catalog & Requests

#### `DS-SERVICE-CATALOG`

**Route:** `/services` (staff), `/portal/services` (client)  
**Spec link:** service-001, service-002

| Element | Specification |
|---------|---------------|
| Header | “Services”; staff: “Add service”; client: browse Published only |
| List/cards | Name, category, short description, status (staff) |
| CTA (portal) | “Request this service” |

#### `DS-MY-SERVICES`

**Route:** `/portal/my-services`  
**Spec link:** service-005

| Element | Specification |
|---------|---------------|
| Header | “My Services” |
| Rows | Title, service name, status, progress %, current stage, slaState |
| Empty | CTA to catalog |

#### `DS-REQUEST-DETAIL`

**Route:** `/service-requests/[id]`, `/portal/service-requests/[id]`  
**Spec link:** service-004, service-006, workflow-008

| Element | Specification |
|---------|---------------|
| Header | Title; status; slaState badge |
| Body | Description, budget/timeline notes |
| Workflow | StageStepper with due dates / progress |
| Thread | RequestComment list + composer |
| Docs | Linked documents |

#### `DS-REQUEST-QUEUE`

**Route:** `/service-requests`  
**Spec link:** service-007

| Element | Specification |
|---------|---------------|
| Header | “Service requests” |
| Filters | assignedTo (me), status, slaState |
| Table | Title, client, service, status, progress, slaState, assignee |

---

## 6. Responsive behavior

- **Primary target:** desktop ≥1280px (Figma artboard).
- **Tablet (768–1279px):** Sidebar collapses to icon rail; tables horizontal scroll.
- **Mobile (<768px):** Out of scope for v1.0 acceptance; shell may show hamburger menu but full parity not required.

---

## 7. Implementation checklist (definition of done)

Global UI acceptance — verify after module UI work:

1. All authenticated pages use `AppShell` with consistent sidebar (§4).
2. Color tokens match §2.1 (no ad-hoc hex in module pages).
3. Every list page uses `DataTable` + `FilterBar` + `PageHeader` pattern.
4. Every detail page uses `Breadcrumb`, section cards, and status badges from §5.
5. Auth pages match `DS-AUTH-SIGNIN` and `DS-AUTH-ACTIVATE` with no sidebar.
6. Screen IDs in module specs link back to this file.
7. Figma assets remain in repo as visual regression reference (not loaded at runtime).

---

## 8. Asset index

| File | Screen ID |
|------|-----------|
| `OpsFlow Sign In.png` | DS-AUTH-SIGNIN |
| `OpsFlow Account Activation.png` | DS-AUTH-ACTIVATE |
| `OpsFlow Properties List.png` | DS-PROP-LIST |
| `OpsFlow Property Detail - Alpha Towers.png` | DS-PROP-DETAIL |
| `OpsFlow Client Directory - Refined.png` | DS-CLIENT-LIST |
| `OpsFlow Client Detail - Sarah Chen.png` | DS-CLIENT-DETAIL |
| `OpsFlow Document Repository.png` | DS-DOC-LIST |
| `OpsFlow Document Detail - Alpha Towers.png` | DS-DOC-DETAIL |
| `OpsFlow Workflow Detail - Lease Approval.png` | DS-WF-DETAIL |
| `OpsFlow Analytics Dashboard.png` | DS-ANALYTICS |
| `OpsFlow Executive Summary.png` | DS-EXEC-SUMMARY |
| `OpsFlow Executive Dashboard.png` | DS-EXEC-ENTERPRISE (out of scope) |
| `OpsFlow User Management.png` | DS-USER-LIST |
