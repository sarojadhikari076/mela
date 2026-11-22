import type { OrderSummary } from '@mela/contracts';
import { formatDayMonthIn, formatMoney, formatTimeIn } from '@mela/i18n';
import { IconTile } from '@mela/native/ui/icon-tile';
import { ListRow } from '@mela/native/ui/row';
import { Chip } from 'heroui-native';
import { useLocale, useNow, useTranslations } from 'use-intl';

import { InitialsAvatar } from './initials-avatar';

export type OrderLineProps = {
  order: OrderSummary;
  /** The organisation's zone, which an order across events is read in (decision 597). */
  timeZone: string;
  /** Left off when every order shown is for one event, where it says nothing. */
  showsEvent: boolean;
  onOpen?: (orderId: string) => void;
  /** As a finger lands on the row: where it starts reading the order it opens. */
  onPressIn?: (orderId: string) => void;
};

const DAY_MS = 86_400_000;

/**
 * One order on a list (decision 1015): who bought, as their initials, or the counter for a box
 * office sale that took no name (decision 458); the code and the event under it; the amount at the
 * end, with when it was paid under it, the time alone for the last day, or its status when it isn't
 * simply paid.
 */
export function OrderLine({ order, timeZone, showsEvent, onOpen, onPressIn }: OrderLineProps) {
  const t = useTranslations('orders');
  const language = useLocale();
  const now = useNow();
  const name =
    order.buyerName.trim() || (order.doorPayment ? t('order.walkUp') : t('detail.guest'));
  const isRecent = now.getTime() - Date.parse(order.paidAt) < DAY_MS;
  const paid = isRecent
    ? formatTimeIn(order.paidAt, { timeZone, language })
    : formatDayMonthIn(order.paidAt, { timeZone, language });

  return (
    <ListRow
      leading={
        order.buyerName.trim() === '' ? (
          <IconTile name={order.doorPayment ? 'boxOffice' : 'person'} />
        ) : (
          <InitialsAvatar name={order.buyerName} size="sm" />
        )
      }
      onPress={
        onOpen &&
        (() => {
          onOpen(order.id);
        })
      }
      onPressIn={
        onPressIn &&
        (() => {
          onPressIn(order.id);
        })
      }
      subtitle={showsEvent ? `${order.code} · ${order.eventName}` : order.code}
      title={name}
      trailing={
        order.status === 'PAID' ? undefined : (
          <Chip
            color={order.status === 'CANCELLED' ? 'danger' : 'warning'}
            size="sm"
            variant="soft"
          >
            {t(`order.status.${order.status}`)}
          </Chip>
        )
      }
      value={formatMoney(order.total)}
      valueDetail={order.status === 'PAID' ? paid : undefined}
    />
  );
}
