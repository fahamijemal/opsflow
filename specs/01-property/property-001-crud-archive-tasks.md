# Tasks: Property CRUD + archive

| Field | Value |
|-------|-------|
| Spec | ./property-001-crud-archive.md |
| Plan | ./property-001-crud-archive-plan.md |

## Tasks

- [x] 1. Prisma `Property` + migration; matrix `properties:read|write|delete` (depends: —)
- [x] 2. Shared types: `PropertyDto`, status helpers, permission codes, `API_PATHS.properties` (depends: —)
- [x] 3. Nest `properties` module: list, get, create, patch, soft-delete; RBAC (depends: 1, 2)
- [x] 4. Service unit tests: create/list/get/patch/archive, validation, archived hidden from list (depends: 3)
- [x] 5. Web `/properties` page: table, create/edit forms, archive; query invalidation; home link (depends: 2, 3)
- [x] 6. Verify acceptance criteria in `property-001-crud-archive.md`; update module README backlog to implemented (depends: 1–5)

## Notes

Implement only listed tasks. Do not add maintenance, occupancy, or rich filters. Spec changes require re-approval.
