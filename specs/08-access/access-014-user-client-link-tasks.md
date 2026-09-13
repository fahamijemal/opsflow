# Tasks: User ↔ Client link

| Field | Value |
|-------|-------|
| Spec | ./access-014-user-client-link.md |
| Plan | ./access-014-user-client-link-plan.md |

## Tasks

- [x] 1. Prisma `User.clientId` FK + unique index + migration (depends: —)
- [x] 2. Shared `AuthUserDto.clientId`; JWT + RequestUser carry `clientId` (depends: 1)
- [x] 3. Auth `toAuthUserDto` / issueSession include `clientId`; users service rejects `role=client` without `clientId` (depends: 2)
- [x] 4. Unit tests for me/session + unique conflict (depends: 3)
- [x] 5. Verify acceptance criteria (depends: 4)

## Notes

Implement only listed tasks. Spec changes require re-approval.
