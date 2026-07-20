# Plan: Property list / filter

| Field | Value |
|-------|-------|
| Spec | ./property-002-list-filter.md |
| Status | implemented |

## Approach

Extend `PropertiesService.list` with Prisma `where`/`orderBy` from query params. Wire controller query parsing. Extend `/properties` page filter bar + table header sorting; keep server pagination.

## Files / areas touched

- `apps/api/src/properties/properties.service.ts` (+ spec tests)
- `apps/api/src/properties/properties.controller.ts`
- `apps/web/src/app/properties/page.tsx`
- `apps/web/src/app/properties/properties-table.tsx`
- `specs/01-property/README.md` backlog

## Risks

- Date-only strings need UTC day bounds to avoid off-by-one
- Type is free text — exact match may feel strict; matches wireframe Type filter

## Cross-module impact

- None

## Test plan

| AC | Check |
|----|--------|
| 1–4 | Unit tests on list filters/sort/validation |
| 5–6 | Manual/smoke: filter + search on `/properties` |
