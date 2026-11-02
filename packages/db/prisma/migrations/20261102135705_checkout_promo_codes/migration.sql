-- AlterTable
ALTER TABLE "checkout" ADD COLUMN     "discount_ticket_type_ids" UUID[] DEFAULT ARRAY[]::UUID[],
ADD COLUMN     "discount_type" TEXT,
ADD COLUMN     "discount_value" INTEGER,
ADD COLUMN     "payment_attempt" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "promo_code" TEXT,
ADD COLUMN     "promo_code_id" UUID;

-- AlterTable
ALTER TABLE "order" ADD COLUMN     "promo_code" TEXT;
