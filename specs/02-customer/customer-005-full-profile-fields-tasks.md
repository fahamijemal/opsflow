# Tasks: Full client profile fields

| Field | Value |
|-------|-------|
| Spec | ./customer-005-full-profile-fields.md |
| Plan | ./customer-005-full-profile-fields-plan.md |

## Tasks

- [x] 1. Prisma Client profile columns + migration (depends: —)
- [x] 2. Shared ClientDto / self DTO + validation lengths (depends: 1)
- [x] 3. Nest create/patch/self: field rules, notes omit on self, manager FK check (depends: 2)
- [x] 4. Unit tests for AC 1–4 (depends: 3)
- [x] 5. Web staff form/detail + portal profile fields (depends: 2, 3)
- [x] 6. Verify acceptance criteria (depends: 4, 5)

## Notes

Implement only listed tasks. Spec changes require re-approval.

Portal profile **page** is customer-006; staff form/detail + self API/DTO rules land here.
