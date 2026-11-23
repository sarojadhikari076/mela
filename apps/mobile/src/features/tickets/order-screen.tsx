import type { OrderTickets } from '@mela/contracts';
import { eventStart, formatMoney } from '@mela/i18n';
import { BELOW_HEADER, SCROLLS_BELOW_HEADER, Screen } from '@mela/native/screen';
import { Text } from '@mela/native/text';
import { EmptyState, ErrorState } from '@mela/native/ui/empty-state';
import { Notice } from '@mela/native/ui/form-field';
import { IconTile } from '@mela/native/ui/icon-tile';
import { QuickActions, type QuickAction } from '@mela/native/ui/quick-actions';
import { ListCard, ListRow } from '@mela/native/ui/row';
import { Section } from '@mela/native/ui/section';
import { RowsSkeleton } from '@mela/native/ui/skeletons';
import { Card, Spinner } from 'heroui-native';
import { ScrollView, View } from 'react-native';
import { useLocale, useTranslations } from 'use-intl';

import { TicketCards } from './ticket-cards';

/** What an order's own page can't show: its token refused, or no answer with nothing kept. */
export type OrderProblem = 'refused' | 'unreachable' | null;

export type OrderScreenProps = {
  order: OrderTickets | undefined;
  problem: OrderProblem;
  onRetry: () => void;
  onDirections: () => void;
  onCalendar: () => void;
  onShare: () => void;
  onPdf: () => void;
  onInvoice: () => void;
  /** Reporting a problem to the organiser, from this order (doc 23's B6). */
  onReport: () => void;
  isSavingPdf: boolean;
};

type Line = { id: string; name: string; quantity: number };

/** The order's lines its tickets don't already show, such as parking or a T-shirt. */
function alsoInOrder(order: OrderTickets): Line[] {
  const ticketed = new Set(order.tickets.map(({ orderItemId }) => orderItemId));

  return order.items.filter(({ id }) => !ticketed.has(id));
}

type WhenAndWhereProps = Pick<OrderScreenProps, 'onDirections'> & { order: OrderTickets };

/** When and where, each a row, the address a tap from directions. */
function WhenAndWhere({ order, onDirections }: WhenAndWhereProps) {
  const t = useTranslations('order');
  const language = useLocale();
  const start = eventStart(order.startsAt, { timeZone: order.timezone, language });

  return (
    <ListCard inset="leading" look="inset">
      <ListRow
        leading={<IconTile name="calendar" />}
        subtitle={start.also ?? undefined}
        title={start.text}
      />
      <ListRow
        accessibilityHint={t('directions')}
        leading={<IconTile name="location" />}
        onPress={onDirections}
        pressOpens="browser"
        subtitle={[order.venueAddress, order.city].filter(Boolean).join(', ')}
        subtitleLines={2}
        title={order.venueName}
      />
    </ListCard>
  );
}

type OrderDetailsProps = { order: OrderTickets };

/** The order itself: its code, who sold it, what it cost, and what else it holds. */
function OrderDetails({ order }: OrderDetailsProps) {
  const t = useTranslations('order');
  const others = alsoInOrder(order);

  return (
    <>
      {others.length > 0 && (
        <Section title={t('alsoInOrder')}>
          <ListCard look="inset">
            {others.map((line) => (
              <ListRow
                key={line.id}
                title={t('line', { quantity: line.quantity, name: line.name })}
              />
            ))}
          </ListCard>
        </Section>
      )}
      <Section title={t('details')}>
        <ListCard look="inset">
          <ListRow title={t('code')} value={order.code} />
          <ListRow title={t('soldBy')} value={order.organiserName} />
          <ListRow title={t('total')} value={formatMoney(order.total)} />
        </ListCard>
      </Section>
      {order.refundPolicy !== '' && (
        <Section title={t('refunds')}>
          <Text className="text-base text-muted">{order.refundPolicy}</Text>
        </Section>
      )}
    </>
  );
}

type OrderActionsProps = Pick<
  OrderScreenProps,
  'onCalendar' | 'onShare' | 'onPdf' | 'onInvoice' | 'isSavingPdf'
> & { order: OrderTickets };

/**
 * Under the tickets: the calendar, sending them on, and their PDF, with the tax invoice beside
 * them when the order has one (decision 468). A void order keeps its calendar and its invoice, but
 * has no tickets to print.
 */
function OrderActions({
  order,
  onCalendar,
  onShare,
  onPdf,
  onInvoice,
  isSavingPdf,
}: OrderActionsProps) {
  const t = useTranslations('order');
  const hasValidTicket = order.tickets.some(({ credential }) => credential !== null);
  const calendar: QuickAction = {
    id: 'calendar',
    icon: 'calendar',
    label: t('calendar'),
    onPress: onCalendar,
  };
  const share: QuickAction = { id: 'share', icon: 'share', label: t('share'), onPress: onShare };
  const pdf: QuickAction = {
    id: 'pdf',
    icon: 'document',
    label: t('pdfShort'),
    onPress: onPdf,
    isBusy: isSavingPdf,
  };
  const invoice: QuickAction = {
    id: 'invoice',
    icon: 'receipt',
    label: t('invoice'),
    onPress: onInvoice,
  };
  const actions = [
    calendar,
    ...(hasValidTicket ? [share, pdf] : []),
    ...(order.invoice === null ? [] : [invoice]),
  ];

  return (
    <View className="gap-2">
      <QuickActions actions={actions} />
      {hasValidTicket && (
        <Text className="text-center text-xs text-muted">{t('shareWarning')}</Text>
      )}
    </View>
  );
}

/**
 * An order's tickets (doc 23's B2): each ticket a card with its QR code, drawn on the phone from
 * the credential kept with the order, so it shows at a gate with no signal; then when and where,
 * the PDF, and the order itself.
 */
export function OrderScreen({
  order,
  problem,
  onRetry,
  onDirections,
  onReport,
  ...actions
}: OrderScreenProps) {
  const t = useTranslations('order');
  const words = useTranslations('common');

  if (order === undefined) {
    return (
      <Screen edges={BELOW_HEADER}>
        <View className="flex-1 justify-center px-5">
          {problem === 'refused' ? (
            <EmptyState description={t('cantOpenBody')} icon="ticket" title={t('cantOpenTitle')} />
          ) : problem === 'unreachable' ? (
            <ErrorState onRetry={onRetry} retry={words('retry')} title={t('unreachableTitle')} />
          ) : (
            <RowsSkeleton rows={3} />
          )}
        </View>
      </Screen>
    );
  }

  return (
    <Screen edges={SCROLLS_BELOW_HEADER}>
      <ScrollView
        contentContainerClassName="gap-6 px-5 pb-3 pt-2"
        contentInsetAdjustmentBehavior="automatic"
        showsVerticalScrollIndicator={false}
      >
        <View className="gap-1">
          <Text
            accessibilityRole="header"
            className="text-[28px] font-bold leading-[34px] text-foreground"
          >
            {order.eventName}
          </Text>
          {order.minimumAge !== null && (
            <Text className="text-sm text-muted">{t('ageAndOver', { age: order.minimumAge })}</Text>
          )}
        </View>
        {order.isReady ? (
          <TicketCards tickets={order.tickets} />
        ) : (
          <Card className="flex-row items-center gap-3">
            <Spinner />
            <Text className="shrink text-base text-foreground">{t('preparing')}</Text>
          </Card>
        )}
        <OrderActions order={order} {...actions} />
        <WhenAndWhere onDirections={onDirections} order={order} />
        {problem === 'unreachable' && <Notice status="warning" title={t('unreachableBody')} />}
        <OrderDetails order={order} />
        <Section title={t('helpTitle')}>
          <ListCard inset="leading" look="inset">
            <ListRow
              leading={<IconTile name="issue" />}
              onPress={onReport}
              subtitle={t('reportHint', { organiser: order.organiserName })}
              subtitleLines={2}
              title={t('report')}
            />
          </ListCard>
        </Section>
      </ScrollView>
    </Screen>
  );
}
