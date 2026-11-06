-- CreateEnum
CREATE TYPE "brand_color" AS ENUM ('RED', 'ORANGE', 'AMBER', 'GREEN', 'TEAL', 'BLUE', 'INDIGO', 'VIOLET', 'PINK', 'SLATE');

-- AlterTable
ALTER TABLE "organization" ADD COLUMN     "brand_color" "brand_color" NOT NULL DEFAULT 'RED';
