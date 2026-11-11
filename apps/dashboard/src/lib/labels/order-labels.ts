import type {
  OrderEvent,
  OrderEventType,
  OrderStatus,
  PaymentProviderId,
  Refund,
  RefundReason,
} from '@mela/contracts';
import {
  DEFAULT_CURRENCY,
  ORDER_STATUS_LABELS,
  ORDER_STATUSES,
  REFUND_REASONS,
  SUPPORTED_CURRENCIES,
} from '@mela/contracts';
import { formatMoney } from '@mela/i18n';

export const ORDER_STATUS_COLORS: Record<
  OrderStatus,
  'default' | 'success' | 'warning' | 'danger'
> = {
  PAID: 'success',
  PARTIALLY_REFUNDED: 'warning',
  REFUNDED: 'default',
  CANCELLED: 'danger',
};

/** Who took an order's money, as an organiser and Mela's staff know them (decision 434). */
export const PAYMENT_PROVIDER_LABELS: Record<PaymentProviderId, string> = {
  STRIPE: 'Stripe',
  KHALTI: 'Khalti',
};

/**
 * What an order's money is, under its figures. Stripe pays the organiser directly and takes its
 * own fee; Khalti pays Mela, whose fee already includes Khalti's (decisions 427 and 436).
 */
export const PAYMENT_RECEIPT_NOTES: Record<PaymentProviderId, string> = {
  STRIPE: 'You receive this before Stripe’s processing fee.',
  KHALTI: 'Paid through Khalti and collected by Mela, whose fee includes Khalti’s.',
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

export type OrderEventTone = 'default' | 'success' | 'warning' | 'danger';

export const ORDER_EVENT_TONES: Record<OrderEventType, OrderEventTone> = {
  ORDER_PLACED: 'success',
  TICKETS_ISSUED: 'default',
  TICKETS_EMAILED: 'default',
  TICKETS_RESEND_REQUESTED: 'default',
  TICKETS_DOWNLOADED: 'default',
  BUYER_CHANGED: 'default',
  REFUND_REQUESTED: 'warning',
  REFUND_SUCCEEDED: 'warning',
  REFUND_FAILED: 'danger',
  REFUND_EMAILED: 'default',
  ORDER_CANCELLED: 'danger',
  CANCELLATION_EMAILED: 'default',
  ATTENDEE_CHANGED: 'default',
  ATTENDEE_EMAIL_REQUESTED: 'default',
  ATTENDEE_EMAILED: 'default',
  REMINDER_EMAILED: 'default',
  TICKET_ADMITTED: 'success',
  TICKET_ADMISSION_UNDONE: 'warning',
  GUEST_ADDED: 'success',
  GUEST_CHANGED: 'default',
  GUEST_REVOKED: 'danger',
  BUYER_DATA_ERASED: 'warning',
};

const BUYER_FIELD_LABELS: Record<string, string> = {
  firstName: 'first name',
  lastName: 'last name',
  email: 'email',
  phone: 'phone',
  addressLine1: 'address',
  addressLine2: 'address',
  city: 'town or city',
  postcode: 'postcode',
  country: 'country',
  note: 'note',
};

function isStatus(value: string | undefined): value is OrderStatus {
  return ORDER_STATUSES.some((status) => status === value);
}

function refundReason(value: string | undefined): string | null {
  const reason = REFUND_REASONS.find((known) => known === value);

  return reason ? REFUND_REASON_LABELS[reason] : null;
}

/** A sentence for each thing that happened, with anything extra on its own line. */
export function describeOrderEvent(
  { type, data }: OrderEvent,
  currency: string,
): { title: string; detail: string | null } {
  const amount = formatMoney({
    amountMinor: Number(data.amountMinor ?? data.totalMinor ?? 0),
    currency: SUPPORTED_CURRENCIES.find((known) => known === currency) ?? DEFAULT_CURRENCY,
  });

  switch (type) {
    case 'ORDER_PLACED':
      return {
        title: data.totalMinor === '0' ? 'Order placed, free' : `Paid ${amount}`,
        detail: data.promoCode ? `Promo code ${data.promoCode}` : null,
      };
    case 'TICKETS_ISSUED':
      return {
        title: data.count === '1' ? '1 ticket issued' : `${data.count ?? 'All'} tickets issued`,
        detail: null,
      };
    case 'TICKETS_EMAILED':
      return { title: 'Tickets emailed', detail: data.to ?? null };
    case 'TICKETS_RESEND_REQUESTED':
      return { title: 'Asked to send the tickets again', detail: null };
    case 'TICKETS_DOWNLOADED':
      return { title: 'Downloaded the tickets', detail: null };
    case 'BUYER_CHANGED': {
      const fields = (data.fields ?? '')
        .split(', ')
        .map((field) => BUYER_FIELD_LABELS[field] ?? field);

      return {
        title: 'Buyer’s details changed',
        detail: [...new Set(fields)].join(', ') || null,
      };
    }
    case 'REFUND_REQUESTED':
      return { title: `Refund of ${amount} started`, detail: refundReason(data.reason) };
    case 'REFUND_SUCCEEDED':
      return {
        title: `${amount} refunded`,
        detail: isStatus(data.status) ? `Order is now ${ORDER_STATUS_LABELS[data.status]}` : null,
      };
    case 'REFUND_FAILED':
      return { title: `Refund of ${amount} failed`, detail: data.reason ?? null };
    case 'REFUND_EMAILED':
      return { title: `Refund of ${amount} emailed`, detail: data.to ?? null };
    case 'ORDER_CANCELLED':
      return {
        title: 'Order cancelled',
        detail:
          data.returnToSale === 'true' ? 'Places went back on sale' : 'Places stayed off sale',
      };
    case 'CANCELLATION_EMAILED':
      return { title: 'Cancellation emailed', detail: data.to ?? null };
    case 'REMINDER_EMAILED':
      return { title: 'Reminder emailed before the event', detail: data.to ?? null };
    case 'ATTENDEE_CHANGED':
      return {
        title: 'Ticket holder changed',
        detail: `${data.ticket ?? ''}: ${data.fields ?? ''}`,
      };
    case 'ATTENDEE_EMAIL_REQUESTED':
      return { title: 'Asked to send a ticket to its holder', detail: data.ticket ?? null };
    case 'TICKET_ADMITTED':
      return {
        title: 'Let in at the door',
        detail: `${data.ticket ?? ''}${data.method === 'MANUAL' ? ', found by search' : ''}`,
      };
    case 'TICKET_ADMISSION_UNDONE':
      return { title: 'Entry undone at the door', detail: data.ticket ?? null };
    case 'GUEST_ADDED':
      return {
        title: 'Added to the guest list',
        detail: data.quantity === '1' ? '1 ticket' : `${data.quantity ?? ''} tickets`,
      };
    case 'GUEST_CHANGED': {
      const fields = (data.fields ?? '')
        .split(', ')
        .filter(Boolean)
        .map((field) => BUYER_FIELD_LABELS[field] ?? field);

      return { title: 'Guest’s details changed', detail: [...new Set(fields)].join(', ') || null };
    }
    case 'GUEST_REVOKED':
      return { title: 'Taken off the guest list', detail: 'Tickets void, and places given back' };
    case 'BUYER_DATA_ERASED':
      return {
        title: 'Buyer asked to be forgotten',
        detail: 'Their details are gone. The order, its totals and its payment are unchanged',
      };
    case 'ATTENDEE_EMAILED':
      return {
        title:
          data.count === '1'
            ? 'Ticket emailed to its holder'
            : `${data.count ?? ''} tickets emailed to their holder`,
        detail: data.to ?? null,
      };
  }
}

export const ORDER_STATUS_FILTER = {
  param: 'status',
  label: 'Filter by status',
  allLabel: 'All statuses',
  options: ORDER_STATUSES.map((value) => ({ value, label: ORDER_STATUS_LABELS[value] })),
};

/**
 * When an order was paid for, as a range of days.
 *
 * Two parameters rather than one, because the alternative -- a name like `range=7d` -- would mean
 * a different week to whoever opened the link, and a download taken from the list would not match
 * the list. The presets write the dates out; see `day-range-filter.tsx`.
 */
export const ORDER_PAID_FILTER = {
  kind: 'days',
  fromParam: 'from',
  toParam: 'to',
  label: 'Paid',
  allLabel: 'Any time',
} as const;
