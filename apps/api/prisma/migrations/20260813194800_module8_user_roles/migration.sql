-- Module 8: store Admin/Manager/Staff on users; stop requiring role_id for authz.

ALTER TABLE "users" ADD COLUMN "phone" TEXT;
ALTER TABLE "users" ADD COLUMN "department" TEXT;
ALTER TABLE "users" ADD COLUMN "role" TEXT;

UPDATE "users" AS u
SET "role" = CASE r."code"
  WHEN 'tenant_admin' THEN 'admin'
  WHEN 'member' THEN 'staff'
  WHEN 'admin' THEN 'admin'
  WHEN 'manager' THEN 'manager'
  WHEN 'staff' THEN 'staff'
  ELSE u."role"
END
FROM "roles" AS r
WHERE u."role_id" = r."id";

ALTER TABLE "users" ALTER COLUMN "role_id" DROP NOT NULL;

CREATE INDEX "users_role_idx" ON "users"("role");
