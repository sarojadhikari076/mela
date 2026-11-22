import type { EventReadiness, EventView, RefundRun, SalesSummary } from '@mela/contracts';
import {
  dateLeafIn,
  formatCount,
  formatDayMonthIn,
  formatLongDateIn,
  formatMoney,
  formatTimeIn,
  LANGUAGE_LOCALES,
} from '@mela/i18n';
import { Text } from '@mela/native/text';
import { DateTile } from '@mela/native/ui/date-tile';
import { Icon } from '@mela/native/ui/icon';
import { IconTile } from '@mela/native/ui/icon-tile';
import { ProgressBar } from '@mela/native/ui/progress-bar';
import { ListCard, ListRow } from '@mela/native/ui/row';
import { Section } from '@mela/native/ui/section';
import { StatCard } from '@mela/native/ui/stat';
import { Image } from 'expo-image';
import { Button, Card, Chip } from 'heroui-native';
import { View } from 'react-native';
import { useLocale, useTranslations } from 'use-intl';

import { STATUS_COLORS } from './events-screen';

type CoverProps = { url: string };

/**
 * The event's artwork across the page's top, as its web page shows it: a 16:9 banner on the
 * card's corners, faded in as it loads and kept on the phone after. Decorative, since the event's
 * name follows it, so screen readers pass over it.
 */
export function Cover({ url }: CoverProps) {
  return (
    <View
      accessibilityElementsHidden
      className="overflow-hidden rounded-3xl bg-default"
      importantForAccessibility="no-hide-descendants"
      style={{ aspectRatio: 16 / 9, borderCurve: 'continuous' }}
    >
      <Image
        accessibilityIgnoresInvertColors
        accessible={false}
        cachePolicy="memory-disk"
        contentFit="cover"
        source={url}
        style={{ width: '100%', height: '100%' }}
        transition={200}
      />
    </View>
  );
}

type EventPartProps = { event: EventView };

/** When it runs in its own zone: the hours on one day, or the day and hour it ends on another. */
function hoursOf(event: EventView, language: 'en' | 'ne') {
  const zone = { timeZone: event.timezone, language };
  const start = dateLeafIn(event.startsAt, zone);
  const end = dateLeafIn(event.endsAt, zone);
  const isOneDay = start.day === end.day && start.month === end.month;
  const ends = isOneDay
    ? formatTimeIn(event.endsAt, zone)
    : `${formatDayMonthIn(event.endsAt, zone)}, ${formatTimeIn(event.endsAt, zone)}`;

  return `${formatTimeIn(event.startsAt, zone)} – ${ends}`;
}

/**
 * The event's name as the page's title, how it stands, and when and where on a card of two rows:
 * its day as a calendar leaf with the hours, and the venue with its address.
 */
export function Header({ event }: EventPartProps) {
  const t = useTranslations('events');
  const language = useLocale();
  const zone = { timeZone: event.timezone, language };
  const leaf = dateLeafIn(event.startsAt, zone);
  const place = event.venueName || event.city;

  return (
    <View className="gap-4">
      <View className="items-start gap-2">
        <Chip color={STATUS_COLORS[event.status]} size="sm" variant="soft">
          {t(`labels.status.${event.status}`)}
        </Chip>
        <Text
          accessibilityRole="header"
          className="text-[28px] font-bold leading-[35px] text-foreground"
        >
          {event.name}
        </Text>
      </View>
      <ListCard inset="leading">
        <ListRow
          leading={<DateTile day={leaf.day} month={leaf.month} />}
          subtitle={hoursOf(event, language)}
          title={formatLongDateIn(event.startsAt, zone)}
        />
        {place !== '' && (
          <ListRow
            leading={<IconTile name="location" />}
            subtitle={event.venueAddress || (place === event.city ? '' : event.city)}
            subtitleLines={2}
            title={place}
            titleLines={2}
          />
        )}
      </ListCard>
    </View>
  );
}

type SalesProps = { sales: SalesSummary };

/** What it has sold: the money across the row with what the organiser receives, the tickets and the orders. */
export function SalesFigures({ sales }: SalesProps) {
  const t = useTranslations('events.detail.kpis');
  const orders = useTranslations('orders');
  const figures = useTranslations('finance.figures');
  const locale = LANGUAGE_LOCALES[useLocale() === 'ne' ? 'ne' : 'en'];
  const revenue = formatMoney(sales.gross);
  const receives = orders('detail.youReceiveAmount', {
    amount: formatMoney(sales.organiserReceives),
  });
  const sold = formatCount(sales.itemCount, locale);
  const count = formatCount(sales.orderCount, locale);

  return (
    <View className="flex-row flex-wrap gap-3">
      <StatCard
        accessibilityLabel={`${t('revenue')}, ${revenue}, ${receives}`}
        footnote={receives}
        icon="money"
        isHero
        label={t('revenue')}
        value={revenue}
      />
      <StatCard
        accessibilityLabel={`${t('sold')}, ${sold}`}
        icon="event"
        label={t('sold')}
        value={sold}
      />
      <StatCard
        accessibilityLabel={`${figures('orders')}, ${count}`}
        icon="order"
        label={figures('orders')}
        value={count}
      />
    </View>
  );
}

/** Each ticket's share of what it has sold: what it took, and how many. */
export function TicketSales({ sales }: SalesProps) {
  const t = useTranslations('events');
  const words = useTranslations('orders.detail');

  if (sales.byTicket.length === 0) {
    return null;
  }

  return (
    <Section title={words('tickets')}>
      <ListCard inset="leading">
        {sales.byTicket.map((ticket) => (
          <ListRow
            key={ticket.ticketTypeId}
            leading={<IconTile name="event" />}
            title={ticket.name}
            titleLines={2}
            value={formatMoney(ticket.revenue)}
            valueDetail={t('soldCount', { count: ticket.sold })}
          />
        ))}
      </ListCard>
    </Section>
  );
}

type ChecklistProps = { readiness: EventReadiness };

/** Each check's mark: done green, needed amber, optional quiet; and its glyph, said by a screen reader. */
const CHECK_LOOKS = {
  done: { icon: 'checkCircle', tone: 'success', glyph: '✓' },
  needed: { icon: 'alert', tone: 'warning', glyph: '•' },
  optional: { icon: 'info', tone: 'neutral', glyph: '○' },
} as const;

/** What a draft still needs before it can go on sale, which is set up on the dashboard. */
export function Checklist({ readiness }: ChecklistProps) {
  const t = useTranslations('events');

  return (
    <Section title={t('checklist')}>
      <ListCard inset="leading">
        {readiness.checks.map(({ check, isDone, isRequired }) => {
          const look = CHECK_LOOKS[isDone ? 'done' : isRequired ? 'needed' : 'optional'];
          const label = t(`labels.readiness.${check}`);

          return (
            <ListRow
              accessibilityLabel={`${look.glyph} ${label}`}
              key={check}
              leading={<IconTile name={look.icon} tone={look.tone} />}
              title={label}
              titleLines={2}
            />
          );
        })}
      </ListCard>
      {!readiness.isReady && <Text className="text-sm text-muted">{t('finishOnDashboard')}</Text>}
    </Section>
  );
}

type RunProps = { run: RefundRun };

/** How far refunding everyone has got: a bar of the orders done, and the money gone back. */
function RefundProgress({ run }: RunProps) {
  const t = useTranslations('events.refundRun');
  const total = run.refundedOrders + run.remainingOrders + run.inProgressOrders;
  const done = t('done', { finished: run.refundedOrders, total });

  if (run.status === 'NOT_STARTED') {
    return (
      <Text className="text-base text-foreground">
        {t('owed', { count: run.remainingOrders, amount: formatMoney(run.remaining) })}
      </Text>
    );
  }

  return (
    <View className="gap-2">
      <Text className="text-base font-medium text-foreground tabular-nums">{done}</Text>
      <ProgressBar
        accessibilityLabel={done}
        tone="success"
        value={total === 0 ? 1 : run.refundedOrders / total}
      />
      <Text className="text-sm text-muted">
        {t('wentBack', { count: run.refundedOrders, amount: formatMoney(run.refunded) })}
      </Text>
    </View>
  );
}

type RefundsProps = RunProps & {
  isBusy: boolean;
  onRefundEveryone: () => void;
  onRetryRefunds: () => void;
};

/** Refunding everyone after a cancellation: what's owed, what went back, and what didn't. */
export function Refunds({ run, isBusy, onRefundEveryone, onRetryRefunds }: RefundsProps) {
  const t = useTranslations('events.refundRun');

  return (
    <Section title={run.status === 'RUNNING' ? t('titleRunning') : t('title')}>
      <Card className="gap-4 p-5">
        <RefundProgress run={run} />
        {run.status === 'RUNNING' && <Text className="text-sm text-muted">{t('running')}</Text>}
        {run.failures.length > 0 && (
          <Text className="text-sm text-danger">{t('failed', { count: run.failures.length })}</Text>
        )}
        {run.manualOrders > 0 && (
          <Text className="text-sm text-muted">{t('manual', { count: run.manualOrders })}</Text>
        )}
        {run.status === 'NOT_STARTED' && run.remainingOrders > 0 && (
          <Button isDisabled={isBusy} onPress={onRefundEveryone} variant="danger">
            <Icon name="refund" size={17} tone="danger-foreground" />
            <Button.Label>{t('refundEveryone')}</Button.Label>
          </Button>
        )}
        {run.failures.length > 0 && run.status !== 'RUNNING' && (
          <Button isDisabled={isBusy} onPress={onRetryRefunds} variant="secondary">
            <Icon name="refresh" size={16} tone="accent-soft-foreground" />
            <Button.Label>{t('retry')}</Button.Label>
          </Button>
        )}
      </Card>
    </Section>
  );
}
