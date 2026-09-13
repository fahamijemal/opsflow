# Feature: Client self-registration

| Field | Value |
|-------|-------|
| Module | Access |
| Owner | Kalid Abdulkerim Behre |
| Status | implemented |
| Spec ID | access-013 |
| Priority | Must |

## Goal

External customers can create a portal account via public self-registration, receive activation (email or demo activate URL), and log in with `role=client` linked to a Client CRM record.

## Out of scope

- Staff invite of clients (may reuse access-008 patterns later)
- OAuth / social login
- Multi-user accounts per Client organization (v1 is 1:1 User↔Client)

## Actors & permissions

| Actor | Can |
|-------|-----|
| Anonymous | `POST /auth/client/register` |
| Pending client | Activate via token (reuse activate pattern from access-008) |
| Active client | Login via existing auth |

## Data

On successful register:

1. Create `Client` with status `Lead` (or `Active` after activate — **Active on activate**).
2. Create `User` with `role=client`, `clientId` set, status inactive until activate.
3. Issue activation token (same family as UserInvite / activate).

Fields collected: email, password, displayName / name, optional phone, optional companyName (maps to Client.companyName or Client.name for organization).

If email already exists on User → `409 EMAIL_TAKEN`. If Client exists with same email and no portal user → link that Client instead of creating a duplicate (preferred).

### Migration notes

- Relies on access-014 `User.clientId`
- May reuse `UserInvite` or parallel `ClientActivation` token table — implementer chooses one pattern documented in plan; prefer reuse of activate endpoints

## API / UI contract

### API

- `POST /api/v1/auth/client/register`
  - Body: `email`, `password`, `displayName`, optional `phone`, optional `companyName`, optional `type` (`individual` \| `organization`, default `individual`)
  - `201` with minimal payload; if SMTP off, return `activateUrl` for local demo (same pattern as invite)
- Activate: existing activate route accepting client-registration tokens
- Login: existing credentials login; session includes `role=client`, `clientId`

### UI

- Route: `/register` (public) — **Design:** `DS-AUTH-REGISTER` (design-system)
- Link from `/login`: “Create a client account”
- After activate → `/login` or auto session → `/portal`

## Acceptance criteria

1. Anonymous can register with valid email/password/name and receive 201.
2. Until activated, login fails with inactive semantics consistent with access-003/008.
3. After activate, login succeeds; `GET /auth/me` returns `role=client` and non-null `clientId`.
4. Duplicate email → `409 EMAIL_TAKEN`.
5. Staff invite/create-user flows remain unchanged.

## Dependencies

- access-012, access-014, access-008/010 patterns
- Module 2 Client create fields (customer-001 / customer-005)

## Open questions

- None.
