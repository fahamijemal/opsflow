-- Module 9 / Module 4 — RequestComment thread (service-006) and
-- workflow instance assignee override for reassign (workflow-006).

-- CreateTable: request_comments
CREATE TABLE "request_comments" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "service_request_id" UUID NOT NULL,
    "author_user_id" UUID NOT NULL,
    "body" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "request_comments_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "request_comments_service_request_id_created_at_idx"
    ON "request_comments"("service_request_id", "created_at" DESC);

-- AddForeignKey: request_comments.service_request_id → service_requests.id
ALTER TABLE "request_comments" ADD CONSTRAINT "request_comments_service_request_id_fkey"
    FOREIGN KEY ("service_request_id") REFERENCES "service_requests"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey: request_comments.author_user_id → users.id
ALTER TABLE "request_comments" ADD CONSTRAINT "request_comments_author_user_id_fkey"
    FOREIGN KEY ("author_user_id") REFERENCES "users"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE;

-- AlterTable: workflow instance current-stage assignee override (workflow-006)
ALTER TABLE "workflow_instances"
    ADD COLUMN "assignee_override_user_id" UUID,
    ADD COLUMN "assignee_override_role" TEXT;
