# Plan: Client self-registration

| Field | Value |
|-------|-------|
| Spec | ./access-013-client-self-register.md |
| Status | implemented |

## Approach

Public `POST /api/v1/auth/client/register` creates (or links) a Client, creates User with `role=client`, `clientId`, status `invited`, and issues a `UserInvite`-style activation token (reuse invite activate endpoint). Optional SMTP; return `activateUrl` when mail is off. Web `/register` (`DS-AUTH-REGISTER`) + login link. After activate, login/session includes `role=client` and `clientId`. Client status becomes `Active` on activate.

## Files / areas touched

- `apps/api/src/foundation/auth/auth.controller.ts`, `auth.service.ts` (+ specs)
- Reuse `UserInvite` + existing activate flow (flag or same table)
- `packages/shared` — register request/response types + `API_PATHS`
- `apps/web/src/app/(auth)/register/page.tsx`, login link
- `apps/web/src/auth.ts` — credentials unchanged; session already carries role/clientId after access-014

## Risks

- Email collision with staff user → `409 EMAIL_TAKEN`
- Existing Client with same email and no portal user → link, do not duplicate
- Password hashing must match invite/activate patterns

## Cross-module impact

- Creates Client rows (Module 2) from Access — allowed for portal onboarding only
- customer-005 fields (`companyName`) optional on register; omit if column not yet migrated (store via name/type until customer-005)

## Test plan

- Register → 201; inactive login fails; activate → login + `/auth/me` has client role + clientId
- Duplicate email → 409
- Staff invite/create unchanged
