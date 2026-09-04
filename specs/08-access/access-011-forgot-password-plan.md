# Plan: Forgot password / reset via email

| Field | Value |
|-------|-------|
| Spec | ./access-011-forgot-password.md |
| Status | implemented |

## Approach

Mirror invite tokens (`UserInvite`) with a `PasswordReset` table and public auth endpoints. Reuse `MailService` for optional SMTP; expose `resetUrl` only when mail was not sent so local demos work without SMTP. Reset success issues the same session payload as activate/login and bridges via NextAuth on the web.

## Files / areas touched

- `apps/api/prisma/schema.prisma` + migration `password_resets`
- `apps/api/src/foundation/auth/auth.service.ts`, `auth.controller.ts`, specs
- `apps/api/src/foundation/mail/mail.service.ts` — `sendPasswordResetEmail`
- `apps/api/src/foundation/auth/auth.module.ts` — import `MailModule`
- `packages/shared/src/index.ts` — types + `API_PATHS`
- `apps/web/src/app/(auth)/login/page.tsx` — link
- `apps/web/src/app/(auth)/login/forgot/page.tsx`, `login/reset/page.tsx`
- Specs + module README

## Risks

- Soft email enumeration via `resetUrl` when SMTP is off — acceptable for internal OpsFlow; production should set SMTP
- AuthService constructor gains `MailService` — update unit tests

## Cross-module impact

- None beyond Module 8 / auth screens

## Test plan

- Unit: forgot for missing/inactive/active; reset preview; reset success + reuse
- Manual: login → forgot → (copy URL or email) → reset → dashboard
