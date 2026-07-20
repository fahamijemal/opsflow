# Tasks: Activate / deactivate user

| Field | Value |
|-------|-------|
| Spec | ./access-003-user-status.md |
| Plan | ./access-003-user-status-plan.md |

## Tasks

- [x] 1. Shared types + AuthUserDto.status + API_PATHS.userStatus (depends: —)
- [x] 2. Prisma `status` column + migration + seed unchanged admin active (depends: —)
- [x] 3. JwtStrategy DB load; login rejects inactive; AuthUserDto includes status (depends: 1, 2)
- [x] 4. UsersService.updateStatus + PATCH controller; audit (depends: 1, 2)
- [x] 5. Web `/users` status display + Admin toggle (depends: 1, 4)
- [x] 6. Unit tests + smoke ACs (depends: 3, 4)
- [x] 7. Mark README access-003 implemented (depends: 6)

## Notes

Implement only listed tasks. Spec changes require re-approval.
