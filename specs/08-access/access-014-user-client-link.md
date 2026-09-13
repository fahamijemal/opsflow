# Feature: User ↔ Client link

| Field | Value |
|-------|-------|
| Module | Access |
| Owner | Kalid Abdulkerim Behre |
| Status | implemented |
| Spec ID | access-014 |
| Priority | Must |

## Goal

Link portal users to Module 2 Client records via nullable `User.clientId`, enforced 1:1 in v1, and expose `clientId` on auth session / AuthUserDto.

## Out of scope

- Multiple portal users per Client
- Staff users linked to Client
- Changing `clientId` via self-service profile

## Actors & permissions

| Actor | Can |
|-------|-----|
| System / register | Set `clientId` on create (access-013) |
| Admin | May set/clear `clientId` only via documented admin maintenance if needed; not required for v1 MVP |
| Client | Cannot change `clientId` |

## Data

### `User` addition

| Field | Type | Notes |
|-------|------|-------|
| clientId | UUID NULL FK → Client | Unique when non-null |

Staff/admin/manager: `clientId` always null.  
Client role: `clientId` required after successful register/activate.

### Migration notes

- Add `clientId` column + unique partial index
- No backfill required for existing staff users

## API / UI contract

- `AuthUserDto` / `GET /auth/me` includes `clientId: string | null`
- JWT claims include `clientId` when present
- Creating `role=client` without `clientId` → validation error

## Acceptance criteria

1. Schema includes `User.clientId` with FK and uniqueness when set.
2. Session for portal user exposes `clientId`.
3. Two users cannot share the same `clientId` (unique constraint / 409 on conflict).
4. Staff users retain `clientId = null`.

## Dependencies

- access-001; Module 2 Client table

## Open questions

- None.
