# Plan: Service catalog CRUD

| Field | Value |
|-------|-------|
| Spec | ./service-001-catalog-crud.md |
| Status | approved |

## Approach

Add Nest `services` module + Prisma `Service` model (Draft/Published/Retired, optional `defaultWorkflowTemplateId`). Bump permission matrix with `services:write` (admin/manager) and `services:read`. Staff UI at `/services` (`DS-SERVICE-CATALOG`). Seed seven Published example offerings.

## Files / areas touched

- `apps/api/prisma/schema.prisma` + migration + seed
- `packages/config/permission-matrix.json`
- `packages/shared` — Service DTO, API paths
- `apps/api/src/services/` — controller/service/DTOs + RBAC
- `apps/web` — `/services` catalog admin
- Unit tests for create/publish/validation/403

## Risks

- Optional FK to WorkflowTemplate — allow null until templates exist
- Category/status enums must reject invalid values with `VALIDATION_ERROR`

## Cross-module impact

- Module 8 matrix bump
- Unlocks service-002 browse and service-003 default workflow

## Test plan

- Admin creates Draft then publishes
- Invalid category/status → 400
- Staff write → 403
- Seed has ≥7 published offerings
