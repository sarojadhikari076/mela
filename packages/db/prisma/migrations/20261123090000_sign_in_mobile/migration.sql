-- A buyer's sign-in mobile, for signing in by texted code (decision 1034).
ALTER TABLE "user" ADD COLUMN "phone_number" TEXT,
ADD COLUMN "phone_number_verified" BOOLEAN;

-- One account a mobile.
CREATE UNIQUE INDEX "user_phone_number_key" ON "user"("phone_number");
