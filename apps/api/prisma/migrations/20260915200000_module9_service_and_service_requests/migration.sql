-- Module 9: Service Catalog & Requests
-- CreateTable: services
CREATE TABLE "services" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "name" TEXT NOT NULL,
    "description" TEXT,
    "category" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'Draft',
    "default_workflow_template_id" UUID,
    "estimated_duration_days" INTEGER,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "services_pkey" PRIMARY KEY ("id")
);

-- CreateTable: service_requests
CREATE TABLE "service_requests" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "client_id" UUID NOT NULL,
    "service_id" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "budget_note" TEXT,
    "expected_timeline_note" TEXT,
    "status" TEXT NOT NULL DEFAULT 'Submitted',
    "workflow_instance_id" UUID,
    "assigned_staff_user_id" UUID,
    "created_by_user_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "service_requests_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "services_status_idx" ON "services"("status");
CREATE INDEX "services_created_at_idx" ON "services"("created_at" DESC);

-- CreateIndex
CREATE INDEX "service_requests_client_id_idx" ON "service_requests"("client_id");
CREATE INDEX "service_requests_service_id_idx" ON "service_requests"("service_id");
CREATE INDEX "service_requests_status_idx" ON "service_requests"("status");
CREATE INDEX "service_requests_assigned_staff_user_id_idx" ON "service_requests"("assigned_staff_user_id");
CREATE INDEX "service_requests_created_at_idx" ON "service_requests"("created_at" DESC);

-- AddForeignKey: services.default_workflow_template_id → workflow_templates.id
ALTER TABLE "services" ADD CONSTRAINT "services_default_workflow_template_id_fkey"
    FOREIGN KEY ("default_workflow_template_id") REFERENCES "workflow_templates"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey: service_requests.client_id → clients.id
ALTER TABLE "service_requests" ADD CONSTRAINT "service_requests_client_id_fkey"
    FOREIGN KEY ("client_id") REFERENCES "clients"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey: service_requests.service_id → services.id
ALTER TABLE "service_requests" ADD CONSTRAINT "service_requests_service_id_fkey"
    FOREIGN KEY ("service_id") REFERENCES "services"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey: service_requests.workflow_instance_id → workflow_instances.id
ALTER TABLE "service_requests" ADD CONSTRAINT "service_requests_workflow_instance_id_fkey"
    FOREIGN KEY ("workflow_instance_id") REFERENCES "workflow_instances"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey: service_requests.assigned_staff_user_id → users.id
ALTER TABLE "service_requests" ADD CONSTRAINT "service_requests_assigned_staff_user_id_fkey"
    FOREIGN KEY ("assigned_staff_user_id") REFERENCES "users"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey: service_requests.created_by_user_id → users.id
ALTER TABLE "service_requests" ADD CONSTRAINT "service_requests_created_by_user_id_fkey"
    FOREIGN KEY ("created_by_user_id") REFERENCES "users"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE;
