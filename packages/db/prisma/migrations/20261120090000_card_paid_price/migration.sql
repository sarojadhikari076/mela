-- Stream C: a card's cheapest paid ticket beside its free one (decision 788). Owned by discovery.
-- Null until the next pricing run, about a minute, which reads as "Free" alone in the meantime.

-- AlterTable
ALTER TABLE "event_listing" ADD COLUMN     "from_paid_price_minor" INTEGER;
