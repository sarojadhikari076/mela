import type { AttentionItem, AttentionList, EventView, OrderSummary } from '@mela/contracts';
import { formatDateTimeIn, formatMoney } from '@mela/i18n';
import { Text } from '@mela/native/text';
import { Card, Separator } from 'heroui-native';
import { Fragment, type ReactNode } from 'react';
import { View } from 'react-native';
import { useLocale, useTranslations } from 'use-intl';

/** The most "needs you" lines Home shows; the rest wait for the event's own pages (M5). */
const ATTENTION_SHOWN = 5;
const DAY_MS = 86_400_000;

type SectionProps = { title: string; children: ReactNode };

/** One of Home's sections: its heading, and its lines on a card. */
function Section({ title, children }: SectionProps) {
  return (
    <View className="gap-3">
      <Text accessibilityRole="header" className="text-lg font-semibold text-foreground">
        {title}
      </Text>
      <Card className="py-1">
        <Card.Body>{children}</Card.Body>
      </Card>
    </View>
  );
}

type LineProps = { title: string; detail: string; aside?: ReactNode };

/** A line of a section: what it's about, a detail under it, and a figure at its end. */
function Line({ title, detail, aside }: LineProps) {
  return (
    <View accessible className="flex-row items-center gap-3 py-3">
      <View className="flex-1 gap-0.5">
        <Text className="text-base font-medium text-foreground" numberOfLines={1}>
          {title}
        </Text>
        <Text className="text-sm text-muted" numberOfLines={2}>
          {detail}
        </Text>
      </View>
      {aside}
    </View>
  );
}

type LinesProps<Item> = {
  items: readonly Item[];
  keyOf: (item: Item) => string;
  render: (item: Item) => ReactNode;
};

/** A section's lines, a separator between each. */
function Lines<Item>({ items, keyOf, render }: LinesProps<Item>) {
  return items.map((item, index) => (
    <Fragment key={keyOf(item)}>
      {index > 0 && <Separator />}
      {render(item)}
    </Fragment>
  ));
}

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

type NeedsYouProps = { attention: AttentionList };

/**
 * What needs the organiser across their events, as the dashboard's bell lists it, and the
 * attendee reports waiting on a reply. Drawn only when there is something.
 */
export function NeedsYou({ attention }: NeedsYouProps) {
  const t = useTranslations('organiserHome');
  const words = useTranslations('organiserHome.attention');
  const reports = attention.issues?.needsReply ?? 0;
  const items = attention.items.slice(0, ATTENTION_SHOWN);

  if (items.length === 0 && reports === 0) {
    return null;
  }

  return (
    <Section title={t('needsYou')}>
      <Lines
        items={items}
        keyOf={(item) => `${item.kind}-${item.eventId}-${item.ticketTypeId ?? ''}`}
        render={(item) => (
          <Line
            detail={`${describeAttention(item, words)} · ${item.eventName}`}
            title={item.ticketName ?? item.eventName}
          />
        )}
      />
      {reports > 0 && (
        <>
          {items.length > 0 && <Separator />}
          <Line detail={t('reportsDetail')} title={t('reports', { count: reports })} />
        </>
      )}
    </Section>
  );
}

type ComingUpProps = { events: EventView[]; now: number };

/** The next events on sale: when and where, and how long until each. */
export function ComingUp({ events, now }: ComingUpProps) {
  const t = useTranslations('organiserHome');
  const language = useLocale();

  return (
    <Section title={t('comingUp')}>
      {events.length === 0 ? (
        <Line detail={t('publishHint')} title={t('nothingOnSale')} />
      ) : (
        <Lines
          items={events}
          keyOf={({ id }) => id}
          render={(event) => {
            const isOn = now >= Date.parse(event.startsAt);
            const days = Math.ceil((Date.parse(event.startsAt) - now) / DAY_MS);

            return (
              <Line
                aside={
                  <Text className="text-sm font-medium text-foreground tabular-nums">
                    {isOn ? t('now') : t('inDays', { count: days })}
                  </Text>
                }
                detail={[
                  formatDateTimeIn(event.startsAt, { timeZone: event.timezone, language }),
                  event.city,
                ]
                  .filter((part) => part !== '')
                  .join(' · ')}
                title={event.name}
              />
            );
          }}
        />
      )}
    </Section>
  );
}

type RecentOrdersProps = { orders: OrderSummary[]; timeZone: string };

/** The last few orders: who and how much, then the code, the event and when. */
export function RecentOrders({ orders, timeZone }: RecentOrdersProps) {
  const t = useTranslations('organiserHome');
  const language = useLocale();
  const events = new Set(orders.map(({ eventId }) => eventId));

  if (orders.length === 0) {
    return null;
  }

  return (
    <Section title={t('latestOrders')}>
      <Lines
        items={orders}
        keyOf={({ id }) => id}
        render={(order) => (
          <Line
            aside={
              <View className="items-end gap-0.5">
                <Text className="text-base text-foreground tabular-nums">
                  {formatMoney(order.total)}
                </Text>
                <Text className="text-xs text-muted">
                  {formatDateTimeIn(order.paidAt, { timeZone, language })}
                </Text>
              </View>
            }
            // One event says nothing on each line, so its name is left off.
            detail={events.size > 1 ? `${order.code} · ${order.eventName}` : order.code}
            // A box office sale needn't take a name (decision 458).
            title={order.buyerName.trim() || (order.doorPayment ? t('boxOfficeSale') : t('noName'))}
          />
        )}
      />
    </Section>
  );
}
