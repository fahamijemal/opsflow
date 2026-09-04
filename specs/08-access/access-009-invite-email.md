# Feature: Invite email delivery

| Field | Value |
|-------|-------|
| Module | Access |
| Owner | Kalid Abdulkerim Behre |
| Status | implemented |
| Spec ID | access-009 |
| Priority | Should (closes access-008 email deferral) |

## Goal

When an admin invites or resends an invite, OpsFlow emails the activation link if SMTP is configured. Invite still succeeds and returns `activationUrl` when mail is skipped or fails (admin can copy the link).

## Out of scope

- Forgot-password email
- HTML template designer / marketing email
- Changing invite token / activate APIs beyond response metadata
- Guaranteed delivery / bounce handling

## Actors & permissions

| Actor | Can |
|-------|-----|
| Admin (`users:write`) | Invite / resend (unchanged); email sent as side effect |
| Invitee | Receives email when SMTP configured |

## Data

No schema changes.

## API / UI contract

### Env

| Var | Notes |
|-----|-------|
| `SMTP_HOST` | If unset, email is skipped (logged) |
| `SMTP_PORT` | Default `587` |
| `SMTP_USER` / `SMTP_PASS` | Optional auth |
| `SMTP_FROM` | Default `OpsFlow <noreply@opsflow.local>` |
| `SMTP_SECURE` | `true` for TLS port 465 |
| `WEB_ORIGIN` | Absolute links in email body |

### Behavior

- After creating/resending invite, if `SMTP_HOST` set → send plain-text (and simple HTML) message with activation URL and expiry.
- Extend `InviteUserResponse` with `emailSent: boolean` (true only when transport accepted the message).
- Mail failure: log error; invite still `201`/`200` with `emailSent: false`; activation URL still returned.
- No new endpoints.

### UI

- Users page: after invite/resend, show whether email was sent; keep copyable URL.

## Acceptance criteria

1. With `SMTP_HOST` unset, invite works and `emailSent` is `false`.
2. With SMTP configured, a successful send sets `emailSent: true` and the message contains the activation URL.
3. SMTP failure does not roll back the invite; `emailSent` is `false` and URL remains available.
4. Resend uses the same mail path with the new URL.

## Dependencies

- access-008

## Open questions

- None.
