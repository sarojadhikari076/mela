import {
  DEFAULT_CURRENCY,
  ORDER_STATUSES,
  REFUND_REASONS,
  SUPPORTED_CURRENCIES,
  type OrderEvent,
  type OrderEventType,
} from '@mela/contracts';
import { formatDayMonthIn, formatMoney, formatTimeIn } from '@mela/i18n';
import { Text } from '@mela/native/text';
import { Card, cn } from 'heroui-native';
import { View } from 'react-native';
import { useLocale, useTranslations } from 'use-intl';

type OrderWords = ReturnType<typeof useTranslations<'orders.order'>>;
type Key = Parameters<OrderWords>[0];
type Data = OrderEvent['data'];

/** What one thing that happened says: its sentence, and anything extra under it. */
type Line = readonly [title: string, detail?: string | null];
type Say = (data: Data, t: OrderWords, amount: string) => Line;

/** The fields a change can name, each with its own word under `orders.order.field`. */
const FIELDS = new Set([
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
]);

/** The changed fields, named once each in the reader's words, or nothing when none are named. */
function changed(fields: string | undefined, t: OrderWords): string | null {
  const named = (fields ?? '')
    .split(', ')
    .filter(Boolean)
    .map((field) => (FIELDS.has(field) ? t(`field.${field}` as Key) : field));

  return [...new Set(named)].join(', ') || null;
}

const reasonOf = (value: string | undefined, t: OrderWords) => {
  const reason = REFUND_REASONS.find((known) => known === value);

  return reason ? t(`refundReason.${reason}`) : null;
};

const statusOf = (value: string | undefined, t: OrderWords) => {
  const status = ORDER_STATUSES.find((known) => known === value);

  return status ? t('event.orderIsNow', { status: t(`status.${status}`) }) : null;
};

/** A sentence alone; one with who it went to; one with the ticket it was about. */
const plain =
  (key: Key): Say =>
  (_data, t) => [t(key)];
const sentTo =
  (key: Key): Say =>
  (data, t) => [t(key), data.to];
const aboutTicket =
  (key: Key): Say =>
  (data, t) => [t(key), data.ticket];

/** One sentence for each kind of thing that happens to an order, as the dashboard's timeline says it. */
const SAYS: Record<OrderEventType, Say> = {
  ORDER_PLACED: (data, t, amount) => [
    data.totalMinor === '0' ? t('event.placedFree') : t('event.paid', { amount }),
    data.promoCode ? t('event.promoCode', { code: data.promoCode }) : null,
  ],
  SOLD_AT_BOX_OFFICE: (data, t, amount) => [
    t('event.soldAtBoxOffice', { amount }),
    data.payment ? t(`doorPayment.${data.payment as 'CASH'}`) : null,
  ],
  TICKETS_ISSUED: (data, t) => [
    data.count === undefined
      ? t('event.allTicketsIssued')
      : t('event.ticketsIssued', { count: Number(data.count) }),
  ],
  TICKETS_EMAILED: sentTo('event.ticketsEmailed'),
  TICKETS_TEXTED: sentTo('event.ticketsTexted'),
  TICKETS_TEXT_FAILED: sentTo('event.ticketsTextFailed'),
  TICKETS_RESEND_REQUESTED: plain('event.resendRequested'),
  TICKETS_DOWNLOADED: plain('event.downloaded'),
  BUYER_CHANGED: (data, t) => [t('event.buyerChanged'), changed(data.fields, t)],
  REFUND_REQUESTED: (data, t, amount) => [
    t('event.refundStarted', { amount }),
    reasonOf(data.reason, t),
  ],
  REFUND_SUCCEEDED: (data, t, amount) => [
    t('event.refunded', { amount }),
    statusOf(data.status, t),
  ],
  REFUND_FAILED: (data, t, amount) => [t('event.refundFailed', { amount }), data.reason],
  REFUND_EMAILED: (data, t, amount) => [t('event.refundEmailed', { amount }), data.to],
  ORDER_CANCELLED: (data, t) => [
    t('event.cancelled'),
    data.returnToSale === 'true' ? t('event.backOnSale') : t('event.stayedOffSale'),
  ],
  CANCELLATION_EMAILED: sentTo('event.cancellationEmailed'),
  REMINDER_EMAILED: sentTo('event.reminderEmailed'),
  ATTENDEE_CHANGED: (data, t) => [
    t('event.attendeeChanged'),
    `${data.ticket ?? ''}: ${data.fields ?? ''}`,
  ],
  ATTENDEE_EMAIL_REQUESTED: aboutTicket('event.attendeeEmailRequested'),
  ATTENDEE_EMAILED: (data, t) => [
    t('event.attendeeEmailed', { count: Number(data.count ?? 0) }),
    data.to,
  ],
  TICKET_ADMITTED: (data, t) => [
    t('event.admitted'),
    `${data.ticket ?? ''}${data.method === 'MANUAL' ? t('event.foundBySearch') : ''}`,
  ],
  TICKET_ADMISSION_UNDONE: aboutTicket('event.admissionUndone'),
  GUEST_ADDED: (data, t) => [
    t('event.guestAdded'),
    t('event.guestTickets', { count: Number(data.quantity ?? 0) }),
  ],
  GUEST_CHANGED: (data, t) => [t('event.guestChanged'), changed(data.fields, t)],
  GUEST_REVOKED: (_data, t) => [t('event.guestRevoked'), t('event.guestRevokedDetail')],
  BUYER_DATA_ERASED: (_data, t) => [t('event.erased'), t('event.erasedDetail')],
};

/** Each kind's dot: a sale or an entry green, money going back amber, a failure or an end red. */
const DOTS: Partial<Record<OrderEventType, string>> = {
  ORDER_PLACED: 'bg-success',
  SOLD_AT_BOX_OFFICE: 'bg-success',
  TICKET_ADMITTED: 'bg-success',
  GUEST_ADDED: 'bg-success',
  REFUND_REQUESTED: 'bg-warning',
  REFUND_SUCCEEDED: 'bg-warning',
  TICKET_ADMISSION_UNDONE: 'bg-warning',
  BUYER_DATA_ERASED: 'bg-warning',
  TICKETS_TEXT_FAILED: 'bg-danger',
  REFUND_FAILED: 'bg-danger',
  ORDER_CANCELLED: 'bg-danger',
  GUEST_REVOKED: 'bg-danger',
};

/** What one thing that happened says, the amount it moved in the order's currency. */
function describeOrderEvent({ type, data }: OrderEvent, currency: string, t: OrderWords) {
  const amount = formatMoney({
    amountMinor: Number(data.amountMinor ?? data.totalMinor ?? 0),
    currency: SUPPORTED_CURRENCIES.find((known) => known === currency) ?? DEFAULT_CURRENCY,
  });
  const [title, detail] = SAYS[type](data, t, amount);

  return { title, detail: detail === undefined || detail === '' ? null : detail };
}

type MomentProps = { event: OrderEvent; currency: string; timeZone: string; isLast: boolean };

/** One thing that happened: its dot on the rail, what it was, and who and when, under it. */
function Moment({ event, currency, timeZone, isLast }: MomentProps) {
  const t = useTranslations('orders.order');
  const language = useLocale();
  const { title, detail } = describeOrderEvent(event, currency, t);
  const zone = { timeZone, language };
  const when = `${formatDayMonthIn(event.occurredAt, zone)}, ${formatTimeIn(event.occurredAt, zone)}`;

  return (
    <View accessible className="flex-row gap-3">
      <View className="w-2.5 items-center">
        <View className={cn('mt-[7px] size-2.5 rounded-full', DOTS[event.type] ?? 'bg-muted')} />
        {!isLast && <View className="mt-1 w-px flex-1 bg-separator" />}
      </View>
      <View className={cn('flex-1 gap-0.5', !isLast && 'pb-4')}>
        <Text className="text-base font-medium text-foreground">{title}</Text>
        {detail !== null && (
          <Text className="text-sm text-muted" numberOfLines={1}>
            {detail}
          </Text>
        )}
        <Text className="text-sm text-muted">{`${event.actorName} · ${when}`}</Text>
      </View>
    </View>
  );
}

type OrderTimelineProps = { events: readonly OrderEvent[]; currency: string; timeZone: string };

/**
 * What has happened to an order, newest first (decision 1015): each a dot on a rail, coloured
 * for what it meant, its sentence, and who did it when, as the dashboard's timeline reads.
 */
export function OrderTimeline({ events, currency, timeZone }: OrderTimelineProps) {
  return (
    <Card className="p-4">
      {events.map((event, index) => (
        <Moment
          currency={currency}
          event={event}
          isLast={index === events.length - 1}
          key={event.id}
          timeZone={timeZone}
        />
      ))}
    </Card>
  );
}
