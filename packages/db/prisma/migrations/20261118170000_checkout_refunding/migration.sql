-- A paid checkout is claimed before its money goes back, so a parallel completion can't be undone
-- by the refund (decision 732). Owned by checkout.

-- AlterEnum
ALTER TYPE "checkout_status" ADD VALUE 'REFUNDING' BEFORE 'REFUNDED';
