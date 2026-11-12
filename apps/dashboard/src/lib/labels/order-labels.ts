import type { OrderEvent, OrderEventType, OrderStatus } from '@mela/contracts';
import {
  DEFAULT_CURRENCY,
  ORDER_STATUSES,
  REFUND_REASONS,
  SUPPORTED_CURRENCIES,
} from '@mela/contracts';
import { formatMoney } from '@mela/i18n';
import type { useTranslations } from 'next-intl';

export const ORDER_STATUS_COLORS: Record<
  OrderStatus,
  'default' | 'success' | 'warning' | 'danger'
> = {
  PAID: 'success',
  PARTIALLY_REFUNDED: 'warning',
  REFUNDED: 'default',
  CANCELLED: 'danger',
};

export type OrderEventTone = 'default' | 'success' | 'warning' | 'danger';

export const ORDER_EVENT_TONES: Record<OrderEventType, OrderEventTone> = {
  ORDER_PLACED: 'success',
  SOLD_AT_BOX_OFFICE: 'success',
  TICKETS_ISSUED: 'default',
  TICKETS_EMAILED: 'default',
  TICKETS_TEXTED: 'default',
  TICKETS_TEXT_FAILED: 'danger',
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

/** The `order` messages, from `useTranslations` or `getTranslations`, which type alike. */
export type OrderWords = ReturnType<typeof useTranslations<'order'>>;

/** The fields a buyer's or guest's change can name, each with its own word under `order.field`. */
const BUYER_FIELDS = [
  'firstName',
  'lastName',
  'email',
  'phone',
  'addressLine1',
  'addressLine2',
  'city',
  'postcode',
  'country',
  'note',
] as const;

const isBuyerField = (field: string): field is (typeof BUYER_FIELDS)[number] =>
  BUYER_FIELDS.some((known) => known === field);

/** The changed fields an event lists, named once each, or null when it names none. */
function fieldList(fields: string | undefined, t: OrderWords): string | null {
  const named = (fields ?? '')
    .split(', ')
    .filter(Boolean)
    .map((field) => (isBuyerField(field) ? t(`field.${field}`) : field));

  return [...new Set(named)].join(', ') || null;
}

function isStatus(value: string | undefined): value is OrderStatus {
  return ORDER_STATUSES.some((status) => status === value);
}

function refundReason(value: string | undefined, t: OrderWords): string | null {
  const reason = REFUND_REASONS.find((known) => known === value);

  return reason ? t(`refundReason.${reason}`) : null;
}

type Described = { title: string; detail: string | null };

type Data = OrderEvent['data'];

/** What one event says, from its data, the amount it moved, and the words to say it in. */
type Describe = (data: Data, amount: string, t: OrderWords) => Described;

/** One sentence per kind of event, each with anything extra for its second line. */
const DESCRIBE: Record<OrderEventType, Describe> = {
  ORDER_PLACED: (data, amount, t) => ({
    title: data.totalMinor === '0' ? t('event.placedFree') : t('event.paid', { amount }),
    detail: data.promoCode ? t('event.promoCode', { code: data.promoCode }) : null,
  }),
  SOLD_AT_BOX_OFFICE: (data, amount, t) => ({
    title: t('event.soldAtBoxOffice', { amount }),
    detail: data.payment ? t(`doorPayment.${data.payment as 'CASH' | 'QR' | 'CARD'}`) : null,
  }),
  TICKETS_ISSUED: (data, _amount, t) => ({
    title:
      data.count === undefined
        ? t('event.allTicketsIssued')
        : t('event.ticketsIssued', { count: Number(data.count) }),
    detail: null,
  }),
  TICKETS_EMAILED: (data, _amount, t) => ({
    title: t('event.ticketsEmailed'),
    detail: data.to ?? null,
  }),
  TICKETS_TEXTED: (data, _amount, t) => ({
    title: t('event.ticketsTexted'),
    detail: data.to ?? null,
  }),
  TICKETS_TEXT_FAILED: (data, _amount, t) => ({
    title: t('event.ticketsTextFailed'),
    detail: data.to ?? null,
  }),
  TICKETS_RESEND_REQUESTED: (_data, _amount, t) => ({
    title: t('event.resendRequested'),
    detail: null,
  }),
  TICKETS_DOWNLOADED: (_data, _amount, t) => ({ title: t('event.downloaded'), detail: null }),
  BUYER_CHANGED: (data, _amount, t) => ({
    title: t('event.buyerChanged'),
    detail: fieldList(data.fields, t),
  }),
  REFUND_REQUESTED: (data, amount, t) => ({
    title: t('event.refundStarted', { amount }),
    detail: refundReason(data.reason, t),
  }),
  REFUND_SUCCEEDED: (data, amount, t) => ({
    title: t('event.refunded', { amount }),
    detail: isStatus(data.status)
      ? t('event.orderIsNow', { status: t(`status.${data.status}`) })
      : null,
  }),
  REFUND_FAILED: (data, amount, t) => ({
    title: t('event.refundFailed', { amount }),
    detail: data.reason ?? null,
  }),
  REFUND_EMAILED: (data, amount, t) => ({
    title: t('event.refundEmailed', { amount }),
    detail: data.to ?? null,
  }),
  ORDER_CANCELLED: (data, _amount, t) => ({
    title: t('event.cancelled'),
    detail: data.returnToSale === 'true' ? t('event.backOnSale') : t('event.stayedOffSale'),
  }),
  CANCELLATION_EMAILED: (data, _amount, t) => ({
    title: t('event.cancellationEmailed'),
    detail: data.to ?? null,
  }),
  REMINDER_EMAILED: (data, _amount, t) => ({
    title: t('event.reminderEmailed'),
    detail: data.to ?? null,
  }),
  ATTENDEE_CHANGED: (data, _amount, t) => ({
    title: t('event.attendeeChanged'),
    detail: `${data.ticket ?? ''}: ${data.fields ?? ''}`,
  }),
  ATTENDEE_EMAIL_REQUESTED: (data, _amount, t) => ({
    title: t('event.attendeeEmailRequested'),
    detail: data.ticket ?? null,
  }),
  ATTENDEE_EMAILED: (data, _amount, t) => ({
    title: t('event.attendeeEmailed', { count: Number(data.count ?? 0) }),
    detail: data.to ?? null,
  }),
  TICKET_ADMITTED: (data, _amount, t) => ({
    title: t('event.admitted'),
    detail: `${data.ticket ?? ''}${data.method === 'MANUAL' ? t('event.foundBySearch') : ''}`,
  }),
  TICKET_ADMISSION_UNDONE: (data, _amount, t) => ({
    title: t('event.admissionUndone'),
    detail: data.ticket ?? null,
  }),
  GUEST_ADDED: (data, _amount, t) => ({
    title: t('event.guestAdded'),
    detail: t('event.guestTickets', { count: Number(data.quantity ?? 0) }),
  }),
  GUEST_CHANGED: (data, _amount, t) => ({
    title: t('event.guestChanged'),
    detail: fieldList(data.fields, t),
  }),
  GUEST_REVOKED: (_data, _amount, t) => ({
    title: t('event.guestRevoked'),
    detail: t('event.guestRevokedDetail'),
  }),
  BUYER_DATA_ERASED: (_data, _amount, t) => ({
    title: t('event.erased'),
    detail: t('event.erasedDetail'),
  }),
};

/** A sentence for each thing that happened, with anything extra on its own line. */
export function describeOrderEvent(
  { type, data }: OrderEvent,
  currency: string,
  t: OrderWords,
): Described {
  const amount = formatMoney({
    amountMinor: Number(data.amountMinor ?? data.totalMinor ?? 0),
    currency: SUPPORTED_CURRENCIES.find((known) => known === currency) ?? DEFAULT_CURRENCY,
  });

  return DESCRIBE[type](data, amount, t);
}

/** The status filter over a list of orders, in the reader's language. */
export function orderStatusFilter(t: OrderWords) {
  return {
    param: 'status',
    label: t('filter.status'),
    allLabel: t('filter.allStatuses'),
    options: ORDER_STATUSES.map((value) => ({ value, label: t(`status.${value}`) })),
  };
}

/**
 * When an order was paid for, as a range of days.
 *
 * Two parameters rather than one, because the alternative -- a name like `range=7d` -- would mean
 * a different week to whoever opened the link, and a download taken from the list would not match
 * the list. The presets write the dates out; see `day-range-filter.tsx`.
 */
export function orderPaidFilter(t: OrderWords) {
  return {
    kind: 'days',
    fromParam: 'from',
    toParam: 'to',
    label: t('filter.paid'),
    allLabel: t('filter.anyTime'),
  } as const;
}
