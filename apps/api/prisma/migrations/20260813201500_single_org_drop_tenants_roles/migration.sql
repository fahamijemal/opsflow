-- Single-org cleanup: drop multi-tenant + unused Role/Permission tables.

ALTER TABLE "users" DROP CONSTRAINT IF EXISTS "users_tenant_id_fkey";
ALTER TABLE "users" DROP CONSTRAINT IF EXISTS "users_role_id_fkey";
ALTER TABLE "audit_events" DROP CONSTRAINT IF EXISTS "audit_events_tenant_id_fkey";
ALTER TABLE "file_objects" DROP CONSTRAINT IF EXISTS "file_objects_tenant_id_fkey";
ALTER TABLE "documents" DROP CONSTRAINT IF EXISTS "documents_tenant_id_fkey";

DROP INDEX IF EXISTS "users_tenant_id_idx";
DROP INDEX IF EXISTS "users_role_id_idx";
DROP INDEX IF EXISTS "audit_events_tenant_id_created_at_idx";
DROP INDEX IF EXISTS "audit_events_tenant_id_action_idx";
DROP INDEX IF EXISTS "audit_events_tenant_id_resource_type_resource_id_idx";
DROP INDEX IF EXISTS "file_objects_tenant_id_created_at_idx";
DROP INDEX IF EXISTS "file_objects_tenant_id_deleted_at_idx";
DROP INDEX IF EXISTS "documents_tenant_id_created_at_idx";
DROP INDEX IF EXISTS "documents_tenant_id_category_idx";

ALTER TABLE "users" DROP COLUMN IF EXISTS "tenant_id";
ALTER TABLE "users" DROP COLUMN IF EXISTS "role_id";
ALTER TABLE "audit_events" DROP COLUMN IF EXISTS "tenant_id";
ALTER TABLE "file_objects" DROP COLUMN IF EXISTS "tenant_id";
ALTER TABLE "documents" DROP COLUMN IF EXISTS "tenant_id";

DROP TABLE IF EXISTS "role_permissions";
DROP TABLE IF EXISTS "permissions";
DROP TABLE IF EXISTS "roles";
DROP TABLE IF EXISTS "tenants";

CREATE INDEX IF NOT EXISTS "audit_events_created_at_idx" ON "audit_events"("created_at" DESC);
CREATE INDEX IF NOT EXISTS "audit_events_action_idx" ON "audit_events"("action");
CREATE INDEX IF NOT EXISTS "audit_events_resource_type_resource_id_idx" ON "audit_events"("resource_type", "resource_id");
CREATE INDEX IF NOT EXISTS "file_objects_created_at_idx" ON "file_objects"("created_at" DESC);
CREATE INDEX IF NOT EXISTS "file_objects_deleted_at_idx" ON "file_objects"("deleted_at");
CREATE INDEX IF NOT EXISTS "documents_created_at_idx" ON "documents"("created_at" DESC);
CREATE INDEX IF NOT EXISTS "documents_category_idx" ON "documents"("category");
