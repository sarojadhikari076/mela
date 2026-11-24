import type { AudienceMember, OrderSummary } from '@mela/contracts';
import { formatDateIn, formatMoney } from '@mela/i18n';
import { InitialsAvatar } from '@mela/native/ui/initials-avatar';
import { ListRow } from '@mela/native/ui/row';
import type { RowAction, RowMenu, RowSwipes } from '@mela/native/ui/row-actions';
import { useLocale, useTranslations } from 'use-intl';

import { OrderLine } from '../../shared/order-line';

/**
 * What an order row's menu and swipes do to an order (decision 1082), each absent for a role that
 * may not: the same as the order's own screen offers.
 */
export type OrderRowHandlers = {
  onOpen: (orderId: string) => void;
  onResend?: (order: OrderSummary) => void;
  onShareTickets?: (order: OrderSummary) => void;
  onRefund?: (order: OrderSummary) => void;
  onCancel?: (order: OrderSummary) => void;
};

/** What a buyer's menu does: their orders on the first tab, a call, an email. */
export type BuyerHandlers = {
  onShowOrders?: (buyer: AudienceMember) => void;
  onCall?: (phone: string) => void;
  onEmail?: (email: string) => void;
};

type BuyerLineProps = BuyerHandlers & { buyer: AudienceMember };

/**
 * What a buyer's long press offers (decision 1082): their orders, found by their email or name,
 * and a call or an email where they left one. A menu only: no swipes on a person.
 */
function useBuyerMenu({ buyer, onShowOrders, onCall, onEmail }: BuyerLineProps): RowMenu {
  const t = useTranslations('orders.audience.row');
  const cancel = useTranslations('slot');
  const name = buyer.name || buyer.email || buyer.phone;
  const actions: RowAction[] = [
    ...(onShowOrders
      ? [
          {
            label: t('showOrders'),
            icon: 'orders' as const,
            onPress: () => {
              onShowOrders(buyer);
            },
          },
        ]
      : []),
    ...(onCall && buyer.phone !== ''
      ? [
          {
            label: t('call'),
            icon: 'call' as const,
            onPress: () => {
              onCall(buyer.phone);
            },
          },
        ]
      : []),
    ...(onEmail && buyer.email !== ''
      ? [
          {
            label: t('email'),
            icon: 'mail' as const,
            onPress: () => {
              onEmail(buyer.email);
            },
          },
        ]
      : []),
  ];

  return { title: name, cancel: cancel('cancel'), actions };
}

/**
 * Someone who has bought (decision 1015): their initials, how many orders and when they last
 * bought under their name, and what they spent at the end, each currency on its own, never added.
 */
export function BuyerLine(props: BuyerLineProps) {
  const { buyer } = props;
  const t = useTranslations('orders.audience');
  const menu = useBuyerMenu(props);
  const language = useLocale();
  const name = buyer.name || buyer.email || buyer.phone;
  const [first, ...others] = buyer.spent.map((amount) => formatMoney(amount));
  const subtitle = `${t('ordersCount', { count: buyer.orders })} · ${t('lastOn', {
    when: formatDateIn(buyer.lastOrderAt, { language }),
  })}`;

  return (
    <ListRow
      accessibilityLabel={[
        name,
        subtitle,
        ...buyer.spent.map((amount) => formatMoney(amount)),
      ].join(', ')}
      leading={<InitialsAvatar name={name} size="sm" />}
      menu={menu}
      subtitle={subtitle}
      title={name}
      value={first}
      valueDetail={others.length > 0 ? others.join(' · ') : undefined}
    />
  );
}

type OrderRowProps = OrderRowHandlers & { order: OrderSummary };

/** A sale's money goes back by refund while it still holds some; a box office sale is cancelled. */
const CAN_REFUND: ReadonlySet<OrderSummary['status']> = new Set(['PAID', 'PARTIALLY_REFUNDED']);

type Words = ReturnType<typeof useTranslations<'orders'>>;

/**
 * Taking an order's money back or ending it, by the order's own screen's rule: a sale with money
 * left is refunded, and a paid box office sale is cancelled, its money having gone back by hand.
 */
function moneyAction(
  order: OrderSummary,
  { onRefund, onCancel }: Pick<OrderRowHandlers, 'onRefund' | 'onCancel'>,
  t: Words,
): RowAction | undefined {
  if (order.doorPayment !== null) {
    return onCancel && order.status === 'PAID'
      ? {
          label: t('actions.cancelOrder'),
          icon: 'close',
          isDestructive: true,
          onPress: () => {
            onCancel(order);
          },
        }
      : undefined;
  }

  return onRefund && CAN_REFUND.has(order.status) && order.total.amountMinor > 0
    ? {
        label: t('actions.refund'),
        icon: 'refund',
        isDestructive: true,
        onPress: () => {
          onRefund(order);
        },
      }
    : undefined;
}

/**
 * What an order's row offers beyond opening it (decision 1082), each what its own screen does:
 * a swipe from the start sends its tickets again, as Mail's swipe answers a message; from the end
 * come the tickets to share and, last and red, the refund (or, for a box office sale, the cancel),
 * and a long press offers them all. A role that may not has none of that action.
 */
function useOrderRowActions({
  order,
  onOpen,
  onResend,
  onShareTickets,
  onRefund,
  onCancel,
}: OrderRowProps) {
  const t = useTranslations('orders');
  const cancel = useTranslations('slot');
  const canSend = order.email !== '' || order.phone !== '';
  const resend: RowAction | undefined =
    onResend && canSend
      ? {
          label: t('actions.resendTickets'),
          icon: 'send',
          tone: 'accent',
          onPress: () => {
            onResend(order);
          },
        }
      : undefined;
  const share: RowAction | undefined = onShareTickets && {
    label: t('share'),
    icon: 'share',
    onPress: () => {
      onShareTickets(order);
    },
  };
  const money = moneyAction(order, { onRefund, onCancel }, t);
  // A swipe's words are one short word, as its 76 points hold; the menu has the fuller ones.
  const swipes: RowSwipes = {
    leading: resend && { ...resend, label: t('row.resend') },
    trailing: [
      ...(share ? [{ ...share, label: t('row.share') }] : []),
      ...(money
        ? [{ ...money, label: t(order.doorPayment === null ? 'row.refund' : 'row.cancel') }]
        : []),
    ],
  };
  const menu: RowMenu = {
    title: order.code,
    cancel: cancel('cancel'),
    actions: [
      {
        label: t('row.open'),
        icon: 'chevronRight',
        onPress: () => {
          onOpen(order.id);
        },
      },
      ...(resend ? [resend] : []),
      ...(share ? [share] : []),
      ...(money ? [money] : []),
    ],
  };

  return { swipes, menu };
}

/** An order on the Orders tab: the shared line, with the menu and swipes the role allows. */
export function OrderRow({
  showsEvent,
  timeZone,
  ...props
}: OrderRowProps & { showsEvent: boolean; timeZone: string }) {
  const { swipes, menu } = useOrderRowActions(props);

  return (
    <OrderLine
      menu={menu}
      onOpen={props.onOpen}
      order={props.order}
      showsEvent={showsEvent}
      swipes={swipes}
      timeZone={timeZone}
    />
  );
}
