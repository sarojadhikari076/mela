import type { OrderDetail } from '@mela/contracts';
import { formatDateIn, formatMoney, formatTimeIn } from '@mela/i18n';
import { Text } from '@mela/native/text';
import { Icon } from '@mela/native/ui/icon';
import { IconTile } from '@mela/native/ui/icon-tile';
import { ListCard, ListRow } from '@mela/native/ui/row';
import { SeeAll, Section } from '@mela/native/ui/section';
import { Button, Card, Chip } from 'heroui-native';
import { View } from 'react-native';
import { useLocale, useTranslations } from 'use-intl';

import { InitialsAvatar } from '../../shared/initials-avatar';
import { RunningPage } from '../../shared/running-page';

import { Buyer, Items, Money, Tickets } from './order-parts';
import { OrderTimeline } from './order-timeline';

/** What the account's role lets it do to an order (doc 08's abilities). */
export type OrderPowers = { canEdit: boolean; canRefund: boolean };

export type OrderActions = {
  onEditBuyer: () => void;
  onEditHolder: (ticketId: string) => void;
  onResend: () => void;
  onRefund: () => void;
  onCancel: () => void;
  onPrintTickets: () => void;
  onShareTickets: () => void;
  onInvoice: () => void;
};

export type OrderScreenProps = OrderActions & {
  order: OrderDetail;
  powers: OrderPowers;
  /** A request on its way, so another can't start. */
  isBusy: boolean;
  isRefreshing: boolean;
  onRefresh: () => void;
};

/** An order's state in its colour: paid green, cancelled red, money gone back amber. */
const STATUS_COLORS = {
  PAID: 'success',
  PARTIALLY_REFUNDED: 'warning',
  REFUNDED: 'warning',
  CANCELLED: 'danger',
} as const;

type OrderPartProps = { order: OrderDetail };

/**
 * What the order is at a glance, as the dashboard's drawer opens (decision 405): who bought and
 * its code with its state, then what the buyer paid as the page's figure, what the organiser
 * receives of it, and when it was paid, in the event's own time.
 */
function Summary({ order }: OrderPartProps) {
  const t = useTranslations('orders');
  const language = useLocale();
  const zone = { timeZone: order.timezone, language };
  const hasName = order.buyerName.trim() !== '';
  const name = hasName
    ? order.buyerName.trim()
    : order.doorPayment
      ? t('order.walkUp')
      : t('detail.guest');

  return (
    <Card className="gap-5 p-5">
      <View className="flex-row items-center gap-3">
        {hasName ? (
          <InitialsAvatar name={name} />
        ) : (
          <IconTile name={order.doorPayment ? 'boxOffice' : 'person'} />
        )}
        <View className="flex-1 gap-0.5">
          <Text
            accessibilityRole="header"
            className="text-xl font-semibold text-foreground"
            numberOfLines={2}
          >
            {name}
          </Text>
          <Text className="text-sm text-muted">{order.code}</Text>
        </View>
        <Chip color={STATUS_COLORS[order.status]} size="sm" variant="soft">
          {t(`order.status.${order.status}`)}
        </Chip>
      </View>
      <View accessible className="gap-1">
        <View className="flex-row items-baseline justify-between gap-3">
          <Text className="text-sm font-medium text-muted">{t('detail.buyerPaid')}</Text>
          <Text className="text-xs text-muted tabular-nums">
            {`${formatDateIn(order.paidAt, zone)}, ${formatTimeIn(order.paidAt, zone)}`}
          </Text>
        </View>
        <Text
          adjustsFontSizeToFit
          className="text-4xl font-bold text-foreground tabular-nums"
          numberOfLines={1}
        >
          {formatMoney(order.total)}
        </Text>
        <Text className="text-sm text-muted tabular-nums">
          {`${t('detail.youReceiveAmount', { amount: formatMoney(order.organiserReceives) })}${
            order.refunded.amountMinor > 0
              ? t('detail.refundedSuffix', { amount: formatMoney(order.refunded) })
              : ''
          }`}
        </Text>
      </View>
    </Card>
  );
}

/**
 * The order's one main action, sending its tickets again, as the role allows; then its tickets
 * and invoice as PDFs, on a card of rows as iOS lists a thing's documents.
 */
function Actions(props: OrderScreenProps) {
  const t = useTranslations('orders');
  const { order, powers, isBusy } = props;
  const canResend =
    powers.canEdit && order.kind !== 'GUEST' && (order.email !== '' || order.phone !== '');

  return (
    <View className="gap-4">
      {canResend && (
        <Button isDisabled={isBusy} onPress={props.onResend}>
          <Icon name="send" size={17} tone="accent-foreground" />
          <Button.Label>{t('actions.resendTickets')}</Button.Label>
        </Button>
      )}
      <ListCard inset="leading">
        <ListRow
          isDisabled={isBusy}
          leading={<IconTile name="print" />}
          onPress={props.onPrintTickets}
          title={t('tickets')}
        />
        <ListRow
          isDisabled={isBusy}
          leading={<IconTile name="share" />}
          onPress={props.onShareTickets}
          title={t('share')}
        />
        {order.invoice && (
          <ListRow
            isDisabled={isBusy}
            leading={<IconTile name="document" />}
            onPress={props.onInvoice}
            title={t('invoice')}
          />
        )}
      </ListCard>
    </View>
  );
}

/**
 * Taking money back, beside the payment's title, as the role allows: a sale is refunded, and a
 * box office sale is cancelled, its money having gone back by hand (decision 456).
 */
function MoneyAction({ order, powers, isBusy, onRefund, onCancel }: OrderScreenProps) {
  const t = useTranslations('orders');

  if (powers.canRefund && order.kind === 'SALE' && order.refundable.amountMinor > 0) {
    return (
      <SeeAll
        icon="refund"
        isDisabled={isBusy}
        label={t('actions.refund')}
        onPress={onRefund}
        tone="danger"
      />
    );
  }

  if (powers.canRefund && order.kind === 'BOX_OFFICE' && order.status === 'PAID') {
    return (
      <SeeAll
        icon="close"
        isDisabled={isBusy}
        label={t('actions.cancelOrder')}
        onPress={onCancel}
        tone="danger"
      />
    );
  }

  return null;
}

/**
 * An order on its own screen (doc 23's M5), as the dashboard's drawer: what the buyer paid and
 * what the organiser receives; resending the tickets, and the tickets and invoice as PDFs; the
 * buyer, the tickets, what was bought and the money, with a refund (a sale) or a cancel (a box
 * office sale) beside it; and its timeline. Each change as the account's role allows.
 */
export function OrderScreen(props: OrderScreenProps) {
  const t = useTranslations('orders');
  const { order, powers } = props;

  return (
    <RunningPage
      failed={false}
      isLoaded
      isRefreshing={props.isRefreshing}
      onRefresh={props.onRefresh}
      onRetry={props.onRefresh}
      words={{ failed: t('notFound'), retry: t('retry') }}
    >
      <View className="gap-4">
        <Summary order={order} />
        <Actions {...props} />
      </View>
      <Buyer canEdit={powers.canEdit} onEditBuyer={props.onEditBuyer} order={order} />
      <Tickets canEdit={powers.canEdit} onEditHolder={props.onEditHolder} order={order} />
      <Items order={order} />
      <Money action={<MoneyAction {...props} />} order={order} />
      {order.timeline.length > 0 && (
        <Section title={t('detail.timeline')}>
          <OrderTimeline
            currency={order.total.currency}
            events={order.timeline}
            timeZone={order.timezone}
          />
        </Section>
      )}
    </RunningPage>
  );
}
