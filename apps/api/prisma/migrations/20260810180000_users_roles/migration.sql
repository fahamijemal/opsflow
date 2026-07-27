-- CreateTable
CREATE TABLE "roles" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "roles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "permissions" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "code" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "permissions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "role_permissions" (
    "role_id" UUID NOT NULL,
    "permission_id" UUID NOT NULL,

    CONSTRAINT "role_permissions_pkey" PRIMARY KEY ("role_id","permission_id")
);

-- CreateIndex
CREATE UNIQUE INDEX "roles_code_key" ON "roles"("code");

-- CreateIndex
CREATE UNIQUE INDEX "permissions_code_key" ON "permissions"("code");

-- AddForeignKey
ALTER TABLE "role_permissions" ADD CONSTRAINT "role_permissions_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "roles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "role_permissions" ADD CONSTRAINT "role_permissions_permission_id_fkey" FOREIGN KEY ("permission_id") REFERENCES "permissions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Seed fixed roles / permissions (idempotent codes)
INSERT INTO "roles" ("id", "code", "name") VALUES
  ('11111111-1111-1111-1111-111111111101', 'tenant_admin', 'Tenant Admin'),
  ('11111111-1111-1111-1111-111111111102', 'member', 'Member');

INSERT INTO "permissions" ("id", "code", "description") VALUES
  ('22222222-2222-2222-2222-222222222201', 'users:read', 'List and view users in the tenant'),
  ('22222222-2222-2222-2222-222222222202', 'users:write', 'Create and update users in the tenant'),
  ('22222222-2222-2222-2222-222222222203', 'roles:read', 'List roles and their permissions');

INSERT INTO "role_permissions" ("role_id", "permission_id") VALUES
  ('11111111-1111-1111-1111-111111111101', '22222222-2222-2222-2222-222222222201'),
  ('11111111-1111-1111-1111-111111111101', '22222222-2222-2222-2222-222222222202'),
  ('11111111-1111-1111-1111-111111111101', '22222222-2222-2222-2222-222222222203'),
  ('11111111-1111-1111-1111-111111111102', '22222222-2222-2222-2222-222222222201'),
  ('11111111-1111-1111-1111-111111111102', '22222222-2222-2222-2222-222222222203');

-- AlterTable users
ALTER TABLE "users" ADD COLUMN "role_id" UUID;
ALTER TABLE "users" ADD COLUMN "is_platform_admin" BOOLEAN NOT NULL DEFAULT false;

UPDATE "users"
SET "role_id" = '11111111-1111-1111-1111-111111111101'
WHERE "role_id" IS NULL;

UPDATE "users"
SET "is_platform_admin" = true
WHERE "email" = 'admin@dev.local';

ALTER TABLE "users" ALTER COLUMN "role_id" SET NOT NULL;

-- CreateIndex
CREATE INDEX "users_role_id_idx" ON "users"("role_id");

-- AddForeignKey
ALTER TABLE "users" ADD CONSTRAINT "users_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "roles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
