# Tasks: Forgot password / reset via email

| Field | Value |
|-------|-------|
| Spec | ./access-011-forgot-password.md |
| Plan | ./access-011-forgot-password-plan.md |

## Tasks

- [x] 1. Spec hygiene: README + ui-001 out-of-scope note (depends: —)
- [x] 2. Prisma `PasswordReset` + migration (depends: 1)
- [x] 3. Shared types / API paths / audit actions (depends: 1)
- [x] 4. MailService reset email + AuthService/Controller endpoints + tests (depends: 2, 3)
- [x] 5. Web: `/login/forgot`, `/login/reset`, login link + NextAuth bridge (depends: 3, 4)
- [x] 6. Verify acceptance criteria (depends: 4, 5)

## Notes

Implement only listed tasks. Spec changes require re-approval.
