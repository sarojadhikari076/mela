import type { OrderStatus } from '@ticketpulse/contracts';
import { ORDER_STATUSES } from '@ticketpulse/contracts';

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  PAID: 'Paid',
  PARTIALLY_REFUNDED: 'Partly refunded',
  REFUNDED: 'Refunded',
  CANCELLED: 'Cancelled',
};

export const ORDER_STATUS_COLORS: Record<
  OrderStatus,
  'default' | 'success' | 'warning' | 'danger'
> = {
  PAID: 'success',
  PARTIALLY_REFUNDED: 'warning',
  REFUNDED: 'default',
  CANCELLED: 'danger',
};

export const ORDER_STATUS_FILTER = {
  param: 'status',
  label: 'Filter by status',
  allLabel: 'All statuses',
  options: ORDER_STATUSES.map((value) => ({ value, label: ORDER_STATUS_LABELS[value] })),
};
