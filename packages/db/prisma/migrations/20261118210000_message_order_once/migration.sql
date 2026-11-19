-- An order's text with a key goes once per key (decision 812), as a booking's does
-- (`message_booking_once`): a resend is named by the job that sent it, so a retry of that job finds
-- its row and texts nothing, and one click can't use up the order's three resends.
CREATE UNIQUE INDEX "message_order_once" ON "message"("order_id", "send_key")
  WHERE "order_id" IS NOT NULL AND "send_key" IS NOT NULL;
