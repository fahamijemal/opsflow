-- AlterTable
ALTER TABLE "clients" ADD COLUMN "address" TEXT,
ADD COLUMN "city" TEXT,
ADD COLUMN "country" TEXT,
ADD COLUMN "company_name" TEXT,
ADD COLUMN "job_title" TEXT,
ADD COLUMN "notes" TEXT,
ADD COLUMN "website" TEXT,
ADD COLUMN "assigned_manager_user_id" UUID;

-- CreateIndex
CREATE INDEX "clients_assigned_manager_user_id_idx" ON "clients"("assigned_manager_user_id");

-- AddForeignKey
ALTER TABLE "clients" ADD CONSTRAINT "clients_assigned_manager_user_id_fkey" FOREIGN KEY ("assigned_manager_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
