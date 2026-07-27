-- CreateTable
CREATE TABLE "properties" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "address" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "size" DECIMAL(14,2) NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'Available',
    "archived_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "properties_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "properties_status_idx" ON "properties"("status");

-- CreateIndex
CREATE INDEX "properties_created_at_idx" ON "properties"("created_at" DESC);

-- CreateIndex
CREATE INDEX "properties_archived_at_idx" ON "properties"("archived_at");

-- CreateIndex
CREATE INDEX "properties_name_idx" ON "properties"("name");
