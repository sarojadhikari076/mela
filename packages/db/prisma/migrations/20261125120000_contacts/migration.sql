-- A4, an account's contacts (ADR 0014, decision 1126): the households an account keeps to invite,
-- and the contact a function's household was invited from. Expand only: the release before this
-- never reads either, and a household keeps its own name, count and mobile.

CREATE TABLE "contact" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "invited" INTEGER NOT NULL DEFAULT 1,
    "phone" TEXT,
    "tags" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "contact_pkey" PRIMARY KEY ("id"),
    -- As a household's: a name to call it by, and one to thirty people.
    CONSTRAINT "contact_name_check" CHECK (char_length("name") BETWEEN 1 AND 80),
    CONSTRAINT "contact_invited_check" CHECK ("invited" BETWEEN 1 AND 30),
    -- E.164, as every stored mobile is.
    CONSTRAINT "contact_phone_check" CHECK ("phone" IS NULL OR "phone" ~ '^\+[1-9][0-9]{6,14}$'),
    CONSTRAINT "contact_tags_check" CHECK (cardinality("tags") <= 8)
);

CREATE INDEX "contact_user_id_idx" ON "contact"("user_id");

-- The account goes, and its address book with it (doc 09).
ALTER TABLE "contact" ADD CONSTRAINT "contact_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- A household remembers the contact it came from; the contact going leaves the invitation as it was.
ALTER TABLE "household" ADD COLUMN "contact_id" UUID;

CREATE INDEX "household_contact_id_idx" ON "household"("contact_id");

ALTER TABLE "household" ADD CONSTRAINT "household_contact_id_fkey" FOREIGN KEY ("contact_id") REFERENCES "contact"("id") ON DELETE SET NULL ON UPDATE CASCADE;
