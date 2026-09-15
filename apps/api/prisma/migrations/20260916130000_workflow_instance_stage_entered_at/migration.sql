-- Module 4 — `stageEnteredAt` was declared in schema.prisma (workflow-005 SLA
-- math) but never shipped a migration, leaving live databases behind.
ALTER TABLE "workflow_instances"
    ADD COLUMN IF NOT EXISTS "stage_entered_at" TIMESTAMPTZ(6);
