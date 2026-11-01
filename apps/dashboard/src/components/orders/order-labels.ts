import type { OrderSummary } from '@ticketpulse/contracts';

export const ORDER_STATUS_LABELS: Record<OrderSummary['status'], string> = {
  PAID: 'Paid',
  PARTIALLY_REFUNDED: 'Partly refunded',
  REFUNDED: 'Refunded',
  CANCELLED: 'Cancelled',
};
