-- CreateTable
CREATE TABLE "executive_notes" (
    "id" UUID NOT NULL,
    "linked_entity_type" TEXT NOT NULL,
    "linked_entity_id" UUID NOT NULL,
    "author_id" UUID NOT NULL,
    "note" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "executive_notes_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "executive_notes_linked_entity_type_linked_entity_id_created_at_idx" ON "executive_notes"("linked_entity_type", "linked_entity_id", "created_at" DESC);

-- AddForeignKey
ALTER TABLE "executive_notes" ADD CONSTRAINT "executive_notes_author_id_fkey" FOREIGN KEY ("author_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
