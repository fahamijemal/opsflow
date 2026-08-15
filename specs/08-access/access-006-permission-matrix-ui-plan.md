# Plan: Permission matrix admin UI

| Field | Value |
|-------|-------|
| Spec | ./access-006-permission-matrix-ui.md |
| Status | approved |

## Approach

Add a Next.js `/admin` page that loads `GET /api/v1/roles` and pivots `RoleDto.permissions` into a permission × role grid. Gate the page on `roles:read`. Do not add write APIs.

## Files / areas touched

- `apps/web/src/app/admin/page.tsx`
- `apps/web/src/app/page.tsx` — home link

## Risks

- None material; read-only view of an existing endpoint.

## Cross-module impact

- None. Display only. Other modules keep checking the JSON via `@opsflow/config`.

## Test plan

| AC | Check |
|----|--------|
| 1–2 | Manual / visual: grid vs `permission-matrix.json` |
| 3 | Page checks `roles:read` before fetching |
| 4 | No mutation / form submit on the page |
| 5 | Home link wrapped in `roles:read` |
