-- CreateTable
CREATE TABLE "login_activities" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "success" BOOLEAN NOT NULL,
    "ip_address" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "login_activities_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "login_activities_user_id_created_at_idx" ON "login_activities"("user_id", "created_at" DESC);

-- AddForeignKey
ALTER TABLE "login_activities" ADD CONSTRAINT "login_activities_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
