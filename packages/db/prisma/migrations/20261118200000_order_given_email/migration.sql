-- Privacy rights follow the address an order was placed with, which staff edits never change
-- (decision 806). Owned by orders.

-- AlterTable
ALTER TABLE "order" ADD COLUMN "given_email" TEXT NOT NULL DEFAULT '';

-- CreateIndex
CREATE INDEX "order_given_email_idx" ON "order"("given_email");

-- ---- Hand-written: what Prisma can't say -----------------------------------------------------

UPDATE "order" SET "given_email" = "email";

-- Every insert takes it from the email it was made with, so no path that writes an order, the
-- seed's included, can leave it out.
CREATE FUNCTION "order_given_email"() RETURNS trigger AS $$
BEGIN
  IF NEW."given_email" = '' THEN
    NEW."given_email" := NEW."email";
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "order_given_email_on_insert"
  BEFORE INSERT ON "order"
  FOR EACH ROW EXECUTE FUNCTION "order_given_email"();
