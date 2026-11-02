-- CreateTable
CREATE TABLE "ticket_lookup" (
    "id" UUID NOT NULL,
    "email_hash" TEXT NOT NULL,
    "code_hash" TEXT NOT NULL,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "expires_at" TIMESTAMPTZ NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "ticket_lookup_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ticket_lookup_email_hash_key" ON "ticket_lookup"("email_hash");

-- CreateIndex
CREATE INDEX "ticket_lookup_expires_at_idx" ON "ticket_lookup"("expires_at");
