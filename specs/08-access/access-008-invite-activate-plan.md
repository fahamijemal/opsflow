# Plan: Invite user & account activation

1. Extend shared types (`USER_STATUSES`, invite/activate DTOs, `API_PATHS`) and rebuild `@opsflow/shared`.
2. Add Prisma `UserInvite` model + migration; update auth login/me to reject `invited`.
3. Implement `POST /users/invite`, `POST /users/:id/resend-invite`, `GET/POST /auth/activate` with tests.
4. Wire Users page invite UI (copyable URL, Invited badge, resend) and activate page to real preview + activate APIs.
5. Verify acceptance criteria end-to-end.
