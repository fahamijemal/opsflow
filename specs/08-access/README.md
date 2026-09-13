# Module 08 — User & Access Management

**Module Owner:** Kalid Abdulkerim Behre  
**Status:** draft (SRS v1.0 §4.8)  
**API prefix:** `/api/v1/users`  
**Canonical:** [../00-product/srs.md](../00-product/srs.md)

> **Ownership note:** Section 4.0 lists User & Access as owned by Kalid Jemal; this module header follows the source document attribution (Kalid Abdulkerim Behre).

**Purpose:** Own the identity layer of OpsFlow — user accounts, role assignment, and the permission matrix that every other module relies on to enforce access control. **Must be built first among all modules.**

## Core features (prioritized)

| Priority | Feature |
|---|---|
| Must | User registration and profile management (name, email, phone, department) |
| Must | Role assignment per user: Admin, Manager, Staff, or **Client** (portal) |
| Must | Client self-registration + `User.clientId` link to Module 2 Client |
| Should | Permission matrix view — a single screen showing which role can do what across all other modules |
| Must | Admin panel to activate, deactivate, or reset a user's access |
| Should | Login activity log — timestamp and status of each login attempt per user |
| Must | Self-service profile editing (a user can update their own contact details, not their own role) |

## Data model (key entities)

- `User` (id, name, email, phone, department, role, status, clientId?, createdAt)
- `LoginActivity` (id, userId, timestamp, success, ipAddress)
- `PermissionMatrix` — shared, versioned config at `packages/config/permission-matrix.json`, consumed by every other module's backend (not a database table). Versioned via semantic-version field; every change requires a coordinator-reviewed pull request.

## Required API endpoints (NestJS, REST)

- `GET /users` — paginated list of all users (admin only)
- `GET /users/:id` — single user profile
- `POST /users` — create a new user account
- `PATCH /users/:id/role` — change a user's role (admin only)
- `PATCH /users/:id/status` — activate/deactivate a user
- `PATCH /users/me` — self-service profile update
- `GET /users/:id/login-activity` — login history for a user

Auth integration (NextAuth.js + JWT) is shared infrastructure — document routes in feature specs as needed.

## Access & permissions

| Role | Access |
|---|---|
| Admin | Full CRUD on all users, can assign any role including Client |
| Manager | Can view team members in their scope, cannot change roles |
| Staff | Can view and edit only their own profile |
| Client | Portal only — self profile / own Client; no staff user admin |

## Acceptance criteria (testable)

- A newly created user cannot access any module until a role is explicitly assigned.
- Deactivating a user immediately revokes their access on their next request, without requiring a full logout/login cycle.
- The permission matrix is the single source of truth every other module's backend checks — no module hardcodes its own separate role logic.
- A Staff user attempting an Admin-only action receives HTTP 403 with a body identifying the required role, not a silent failure or generic 500.

## Build priority

Module 8 gates all other modules. See [integration.md](../00-product/integration.md) and [architecture.md](../00-product/architecture.md#build-order-srs-v30).

## Frontend

- Routes: `/login`, `/register`, `/activate` (auth); `/admin/users` (user management); `/profile` (self-service); portal under `/portal` (customer-006)
- Design: [design-system.md §5.1, §5.9](../00-product/design-system.md#51-auth-module-8) — `DS-AUTH-SIGNIN`, `DS-AUTH-REGISTER`, `DS-AUTH-ACTIVATE`, `DS-USER-LIST`, `DS-PROFILE`
- Shell/tokens: [ui-001](../00-product/ui-001-dashboard-shell-auth.md)

## Feature backlog (granular specs)

| Spec ID | Feature | Status |
|---------|---------|--------|
| access-001 | User CRUD + role assignment | implemented |
| access-002 | Permission matrix JSON + guard | implemented |
| access-003 | Activate/deactivate user | implemented — [spec](./access-003-user-status.md) · [plan](./access-003-user-status-plan.md) · [tasks](./access-003-user-status-tasks.md) |
| access-004 | Self-service profile (`PATCH /users/me`) | implemented — [spec](./access-004-self-profile.md) · [plan](./access-004-self-profile-plan.md) · [tasks](./access-004-self-profile-tasks.md) |
| access-005 | Login activity log | implemented — [spec](./access-005-login-activity.md) · [plan](./access-005-login-activity-plan.md) · [tasks](./access-005-login-activity-tasks.md) |
| access-006 | Permission matrix admin UI | implemented — [spec](./access-006-permission-matrix-ui.md) · [plan](./access-006-permission-matrix-ui-plan.md) · [tasks](./access-006-permission-matrix-ui-tasks.md) |
| access-007 | User account maintenance | implemented — [spec](./access-007-user-account-maintenance.md) · [plan](./access-007-user-account-maintenance-plan.md) · [tasks](./access-007-user-account-maintenance-tasks.md) |
| access-008 | Invite user & account activation | implemented — [spec](./access-008-invite-activate.md) · [plan](./access-008-invite-activate-plan.md) · [tasks](./access-008-invite-activate-tasks.md) |
| access-009 | Invite email delivery | implemented — [spec](./access-009-invite-email.md) · [plan](./access-009-invite-email-plan.md) · [tasks](./access-009-invite-email-tasks.md) |
| access-010 | NextAuth frontend session | implemented — [spec](./access-010-nextauth-session.md) · [plan](./access-010-nextauth-session-plan.md) · [tasks](./access-010-nextauth-session-tasks.md) |
| access-011 | Forgot password / reset via email | implemented — [spec](./access-011-forgot-password.md) · [plan](./access-011-forgot-password-plan.md) · [tasks](./access-011-forgot-password-tasks.md) |
| access-012 | Client role & permissions | implemented — [spec](./access-012-client-role-permissions.md) · [plan](./access-012-client-role-permissions-plan.md) · [tasks](./access-012-client-role-permissions-tasks.md) |
| access-013 | Client self-registration | implemented — [spec](./access-013-client-self-register.md) · [plan](./access-013-client-self-register-plan.md) · [tasks](./access-013-client-self-register-tasks.md) |
| access-014 | User ↔ Client link (`clientId`) | implemented — [spec](./access-014-user-client-link.md) · [plan](./access-014-user-client-link-plan.md) · [tasks](./access-014-user-client-link-tasks.md) |

## Cross-cutting UI

| Spec ID | Feature | Status |
|---------|---------|--------|
| ui-001 | Dashboard shell, tokens & auth screens | implemented — [spec](../00-product/ui-001-dashboard-shell-auth.md) · [plan](../00-product/ui-001-dashboard-shell-auth-plan.md) · [tasks](../00-product/ui-001-dashboard-shell-auth-tasks.md) · [design-system](../00-product/design-system.md) |


## How to add a feature

1. Copy `../_templates/feature.md` → `./<slug>.md`
2. Approve → plan → tasks → implement → verify
