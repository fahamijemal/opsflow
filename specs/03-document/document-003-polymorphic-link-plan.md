# Plan: Polymorphic link to entity

| Field | Value |
|-------|-------|
| Spec | ./document-003-polymorphic-link.md |
| Status | implemented |

## Approach

Keep the existing POST/GET documents endpoints. Narrow Document link types to `Property | Client | WorkflowInstance` in `@opsflow/shared` and in `parseOptionalLink`. Add type + UUID fields to the upload form, list filters, table, and detail page. Do not add Property/Client/Workflow modules.

## Files / areas touched

- `packages/shared` — `DOCUMENT_LINK_ENTITY_TYPES`, `isDocumentLinkEntityType`
- `apps/api/src/documents/documents.service.ts` — validate with the Document subset
- `apps/api/src/documents/documents.service.spec.ts` — link create + list filter
- `apps/web/src/app/documents/page.tsx` — upload + filter fields
- `apps/web/src/app/documents/documents-table.tsx` — linked column
- `apps/web/src/app/documents/[id]/page.tsx` — show link
- `specs/03-document/README.md` — backlog status

No Prisma migration.

## Risks

- Easy to “help” by scaffolding Property — do not; that is Module 1
- Easy to add existence checks against missing tables — do not
- document-001 allowed the full shared union including `Document`; this feature tightens writes to the data-model subset

## Cross-module impact

- Publishes the list-filter contract for property-005 / client-004
- Does not write into another module’s tables

## Test plan

| AC | Check |
|----|--------|
| 1 | Service create with Property + UUID → DTO fields set |
| 2 | Create with type `Document` or `Foo` → `VALIDATION_ERROR` |
| 3 | Type without id → 400; omit both → nulls |
| 4 | list filter by Property + id returns only that row |
| 5–6 | Table/detail render the link text |
| 7 | Diff adds no `model Property` / `model Client` / workflow routes |
