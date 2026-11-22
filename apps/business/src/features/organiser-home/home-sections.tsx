import type {
  AttentionItem,
  AttentionKind,
  AttentionList,
  EventView,
  OrderSummary,
} from '@mela/contracts';
import { dateLeafIn, formatMoney, formatTimeIn } from '@mela/i18n';
import { DateTile } from '@mela/native/ui/date-tile';
import { EmptyState } from '@mela/native/ui/empty-state';
import type { IconName } from '@mela/native/ui/icon';
import { IconTile, type TileTone } from '@mela/native/ui/icon-tile';
import { ListCard, ListRow } from '@mela/native/ui/row';
import { Section } from '@mela/native/ui/section';
import { Chip } from 'heroui-native';
import { useLocale, useTranslations } from 'use-intl';

import { OrderLine } from '../../shared/order-line';

/** The most "needs you" lines Home shows; the rest wait for the event's own pages (M5). */
const ATTENTION_SHOWN = 5;
const DAY_MS = 86_400_000;

type AttentionWords = ReturnType<typeof useTranslations<'organiserHome.attention'>>;

/** What needs doing, in the account's language (decision 442). Amounts as receipts write them. */
function describeAttention({ kind, available, orders, amount }: AttentionItem, t: AttentionWords) {
  switch (kind) {
    case 'REFUNDS_OWED':
      return t('REFUNDS_OWED', { amount: amount ? formatMoney(amount) : '', orders: orders ?? 0 });
    case 'LOW_STOCK':
      return t('LOW_STOCK', { available });
    default:
      return t(kind);
  }
}

/** Each kind's icon and how urgent its tile reads: money owed and failures red, the rest amber. */
const ATTENTION_LOOKS = {
  REFUNDS_OWED: { icon: 'refund', tone: 'danger' },
  PUBLISH_FAILED: { icon: 'alert', tone: 'danger' },
  LOW_STOCK: { icon: 'event', tone: 'warning' },
  SALES_ENDING: { icon: 'clock', tone: 'warning' },
  SOLD_OUT: { icon: 'checkCircle', tone: 'success' },
  PAUSED: { icon: 'hold', tone: 'warning' },
} as const satisfies Record<AttentionKind, { icon: IconName; tone: TileTone }>;

type NeedsYouProps = {
  attention: AttentionList;
  onOpenEvent: (eventId: string) => void;
  onOpenIssues?: () => void;
};

/**
 * What needs the organiser across their events, as the dashboard's bell lists it, and the
 * attendee reports waiting on a reply: each with an icon that says how urgent at a glance, and
 * opening the event, or Issues, where it's done. Drawn only when there is something.
 */
export function NeedsYou({ attention, onOpenEvent, onOpenIssues }: NeedsYouProps) {
  const t = useTranslations('organiserHome');
  const words = useTranslations('organiserHome.attention');
  const reports = attention.issues?.needsReply ?? 0;
  const items = attention.items.slice(0, ATTENTION_SHOWN);

  if (items.length === 0 && reports === 0) {
    return null;
  }

  return (
    <Section title={t('needsYou')}>
      <ListCard inset="leading">
        {items.map((item) => {
          const look = ATTENTION_LOOKS[item.kind];

          return (
            <ListRow
              key={`${item.kind}-${item.eventId}-${item.ticketTypeId ?? ''}`}
              leading={<IconTile name={look.icon} tone={look.tone} />}
              onPress={() => {
                onOpenEvent(item.eventId);
              }}
              subtitle={`${describeAttention(item, words)} · ${item.eventName}`}
              subtitleLines={2}
              title={item.ticketName ?? item.eventName}
            />
          );
        })}
        {reports > 0 && (
          <ListRow
            key="reports"
            leading={<IconTile name="issue" tone="warning" />}
            onPress={onOpenIssues}
            subtitle={t('reportsDetail')}
            title={t('reports', { count: reports })}
          />
        )}
      </ListCard>
    </Section>
  );
}

type ComingUpProps = {
  events: EventView[];
  now: number;
  onOpenEvent: (eventId: string) => void;
  onSeeAll: () => void;
};

/**
 * The next events on sale, each led by its day as a calendar leaf: when and where under its name,
 * and how long until it at the end, "Now" in the accent once it's on.
 */
export function ComingUp({ events, now, onOpenEvent, onSeeAll }: ComingUpProps) {
  const t = useTranslations('organiserHome');
  const language = useLocale();

  if (events.length === 0) {
    return (
      <Section title={t('comingUp')}>
        <EmptyState
          description={t('publishHint')}
          icon="event"
          isFramed
          title={t('nothingOnSale')}
        />
      </Section>
    );
  }

  return (
    <Section
      link={{ label: t('seeAll'), onPress: onSeeAll, accessibilityLabel: t('seeAllEvents') }}
      title={t('comingUp')}
    >
      <ListCard inset="leading">
        {events.map((event) => {
          const isOn = now >= Date.parse(event.startsAt);
          const days = Math.ceil((Date.parse(event.startsAt) - now) / DAY_MS);
          const zone = { timeZone: event.timezone, language };
          const leaf = dateLeafIn(event.startsAt, zone);

          return (
            <ListRow
              key={event.id}
              leading={<DateTile day={leaf.day} isHighlighted={isOn} month={leaf.month} />}
              onPress={() => {
                onOpenEvent(event.id);
              }}
              subtitle={[`${leaf.weekday} ${formatTimeIn(event.startsAt, zone)}`, event.city]
                .filter((part) => part !== '')
                .join(' · ')}
              title={event.name}
              titleLines={2}
              trailing={
                isOn ? (
                  <Chip color="accent" size="sm" variant="soft">
                    {t('now')}
                  </Chip>
                ) : undefined
              }
              valueDetail={isOn ? undefined : t('inDays', { count: days })}
            />
          );
        })}
      </ListCard>
    </Section>
  );
}

type RecentOrdersProps = {
  orders: OrderSummary[];
  timeZone: string;
  onOpen: (orderId: string) => void;
  onSeeAll: () => void;
};

/** The last few orders, each opening on its own screen, and the way to all of them. */
export function RecentOrders({ orders, timeZone, onOpen, onSeeAll }: RecentOrdersProps) {
  const t = useTranslations('organiserHome');
  const events = new Set(orders.map(({ eventId }) => eventId));

  if (orders.length === 0) {
    return null;
  }

  return (
    <Section
      link={{ label: t('seeAll'), onPress: onSeeAll, accessibilityLabel: t('seeAllOrders') }}
      title={t('latestOrders')}
    >
      <ListCard inset="leading">
        {orders.map((order) => (
          <OrderLine
            key={order.id}
            onOpen={onOpen}
            order={order}
            // One event says nothing on each line, so its name is left off.
            showsEvent={events.size > 1}
            timeZone={timeZone}
          />
        ))}
      </ListCard>
    </Section>
  );
}
