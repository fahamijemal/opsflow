# Feature: NextAuth frontend session

| Field | Value |
|-------|-------|
| Module | Access / ui-001 |
| Owner | Kalid Abdulkerim Behre |
| Status | implemented |
| Spec ID | access-010 |
| Priority | Must (SRS stack: NextAuth.js frontend + JWT backend) |

## Goal

Replace ad-hoc-only login UX with NextAuth.js (Auth.js) Credentials provider that authenticates against Nest `POST /auth/login`, stores the Nest JWT for API calls, and uses NextAuth `signOut` for Sign Out — closing the AGENTS.md / ui-001 NextAuth gap without changing the Nest JWT API.

## Out of scope

- OAuth / social providers
- Nest-side session store rewrite
- HttpOnly cookie auth to Nest (Nest remains Bearer JWT)
- Activate flow NextAuth session (activate still sets token then redirects; may call NextAuth `signIn` with credentials after activate or keep token bridge)

## Actors & permissions

Unauthenticated users sign in via `/login`. Authenticated users sign out via shell.

## Data

No Prisma changes. NextAuth JWT/session holds: `accessToken`, user id/email/name/role for display if needed.

## API / UI contract

### Packages

- `next-auth` (Auth.js v5) on `@opsflow/web`

### Routes

- `GET/POST /api/auth/[...nextauth]` — NextAuth handlers
- Login page: `signIn('credentials', { email, password, redirect: false })` → on success store Nest `accessToken` for `apiFetch` (session + `auth-token` bridge) → `/dashboard`
- Activate: after `POST /auth/activate`, set access token and optionally update NextAuth session; redirect `/dashboard`
- `AppShell` Sign Out: `signOut({ callbackUrl: '/login' })` + clear token bridge

### Env (web)

- `NEXTAUTH_URL` / `AUTH_URL`
- `NEXTAUTH_SECRET` / `AUTH_SECRET`
- `NEXT_PUBLIC_API_URL` (existing) for credentials authorize server-side call to Nest

### Compatibility

- `getAccessToken()` continues to work for `apiFetch` / Socket.IO (synced from NextAuth session / login).

## Acceptance criteria

1. Login via NextAuth Credentials succeeds against Nest and reaches `/dashboard` with authenticated API calls.
2. Sign Out uses NextAuth `signOut` and returns to `/login`; subsequent API calls are unauthenticated.
3. Nest JWT validation is unchanged (Bearer token).
4. Activate still lands on `/dashboard` with a working session/token.

## Dependencies

- access-001 auth login, ui-001, access-008 activate

## Open questions

- None.
