import type { OrderStatus, Refund, RefundReason } from '@ticketpulse/contracts';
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

export const REFUND_REASON_LABELS: Record<RefundReason, string> = {
  REQUESTED_BY_CUSTOMER: 'The buyer asked',
  DUPLICATE: 'Duplicate order',
  FRAUDULENT: 'Fraud',
  EVENT_CHANGED: 'The event changed',
  EVENT_CANCELLED: 'The event was cancelled',
  OTHER: 'Something else',
};

export const REFUND_STATUS_LABELS: Record<Refund['status'], string> = {
  PENDING: 'On its way',
  SUCCEEDED: 'Refunded',
  FAILED: 'Failed',
};

export const ORDER_STATUS_FILTER = {
  param: 'status',
  label: 'Filter by status',
  allLabel: 'All statuses',
  options: ORDER_STATUSES.map((value) => ({ value, label: ORDER_STATUS_LABELS[value] })),
};
