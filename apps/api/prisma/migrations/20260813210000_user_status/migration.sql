-- Module 8 access-003: user activate/deactivate

ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "status" TEXT NOT NULL DEFAULT 'active';

CREATE INDEX IF NOT EXISTS "users_status_idx" ON "users"("status");
