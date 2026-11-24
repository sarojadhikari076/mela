import type { OrderSummary } from '@mela/contracts';
import { formatDayMonthIn, formatMoney, formatTimeIn } from '@mela/i18n';
import { IconTile } from '@mela/native/ui/icon-tile';
import { InitialsAvatar } from '@mela/native/ui/initials-avatar';
import { ListRow } from '@mela/native/ui/row';
import type { RowMenu, RowSwipes } from '@mela/native/ui/row-actions';
import { useLocale, useNow, useTranslations } from 'use-intl';

export type OrderLineProps = {
  order: OrderSummary;
  /** The organisation's zone, which an order across events is read in (decision 597). */
  timeZone: string;
  /** Left off when every order shown is for one event, where it says nothing. */
  showsEvent: boolean;
  onOpen?: (orderId: string) => void;
  /** As a finger lands on the row: where it starts reading the order it opens. */
  onPressIn?: (orderId: string) => void;
  /** A long press's menu and a swipe's actions, on the lists that offer them (decision 1082). */
  menu?: RowMenu;
  swipes?: RowSwipes;
};

const DAY_MS = 86_400_000;

/**
 * One order on a list (decision 1015): who bought, as their initials, or the counter for a box
 * office sale that took no name (decision 458); its status first where it isn't simply paid, in
 * amber or red, then the code and the event under it; the amount at the end, with when it was paid
 * under it, the time alone for the last day.
 */
export function OrderLine({
  order,
  timeZone,
  showsEvent,
  onOpen,
  onPressIn,
  menu,
  swipes,
}: OrderLineProps) {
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
      menu={menu}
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
      subtitle={[
        order.status === 'PAID' ? '' : t(`order.status.${order.status}`),
        order.code,
        showsEvent ? order.eventName : '',
      ]
        .filter((part) => part !== '')
        .join(' · ')}
      subtitleTone={
        order.status === 'PAID' ? 'muted' : order.status === 'CANCELLED' ? 'danger' : 'warning'
      }
      swipes={swipes}
      title={name}
      value={formatMoney(order.total)}
      valueDetail={paid}
    />
  );
}
