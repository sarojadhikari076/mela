import type { PlatformEvent, PlatformPayout, RefundByHand } from '@mela/contracts';
import { formatDate, formatMoney, PAYMENT_PROVIDER_LABELS } from '@mela/i18n';
import { ListRow } from '@mela/native/ui/row';
import { Chip } from 'heroui-native';

type EventLineProps = { event: PlatformEvent; onOpen: (event: PlatformEvent) => void };

/**
 * One event as the console's events table lists it (decision 1029): its name, its organiser and
 * where and when, and what it has sold. Its listing is the list's own filter, so not said again.
 */
export function EventLine({ event, onOpen }: EventLineProps) {
  return (
    <ListRow
      accessibilityLabel={`${event.name}, actions`}
      onPress={() => {
        onOpen(event);
      }}
      pressOpens="menu"
      subtitle={[event.organizationName, formatDate(event.startsAt), event.city]
        .filter((part) => part !== '')
        .join(' · ')}
      title={event.name}
      value={event.orders === 0 ? undefined : formatMoney(event.gross)}
      valueDetail={
        event.orders === 0
          ? undefined
          : `${String(event.orders)} ${event.orders === 1 ? 'order' : 'orders'}`
      }
    />
  );
}

type RefundLineProps = { refund: RefundByHand; onOpen: (refund: RefundByHand) => void };

/** "4 days left", or how late, from when Nepal's rule says it's due (decision 465). */
function dueIn(dueAt: string): { text: string; isLate: boolean } {
  const days = Math.ceil((Date.parse(dueAt) - Date.now()) / 86_400_000);

  if (days < 0) {
    return { text: `${String(-days)} ${-days === 1 ? 'day' : 'days'} late`, isLate: true };
  }

  return { text: days === 0 ? 'Due today' : `${String(days)} days left`, isLate: days <= 1 };
}

/**
 * One refund to send by hand: the order and the amount, who it goes back to through which wallet,
 * and how long is left; once done, whether it went.
 */
export function RefundLine({ refund, onOpen }: RefundLineProps) {
  const due = dueIn(refund.dueAt);
  const isWaiting = refund.status === 'PENDING';

  return (
    <ListRow
      accessibilityLabel={`${refund.order.code}, refund actions`}
      onPress={() => {
        onOpen(refund);
      }}
      pressOpens="menu"
      subtitle={[
        refund.buyer.name,
        PAYMENT_PROVIDER_LABELS[refund.provider],
        refund.event.name,
      ].join(' · ')}
      title={`${formatMoney(refund.amount)} · ${refund.order.code}`}
      trailing={
        isWaiting ? (
          <Chip color={due.isLate ? 'danger' : 'warning'} size="sm" variant="soft">
            {due.text}
          </Chip>
        ) : (
          <Chip
            color={refund.status === 'SUCCEEDED' ? 'success' : 'danger'}
            size="sm"
            variant="soft"
          >
            {refund.status === 'SUCCEEDED' ? 'Sent' : 'Not sent'}
          </Chip>
        )
      }
    />
  );
}

type PayoutLineProps = { payout: PlatformPayout; onOpen: (payout: PlatformPayout) => void };

/**
 * One payout: who it goes to and how much, to which account and since when. The list shows one
 * state at a time, so its state isn't said again on each row.
 */
export function PayoutLine({ payout, onOpen }: PayoutLineProps) {
  return (
    <ListRow
      accessibilityLabel={`${payout.organization.name}, payout actions`}
      onPress={() => {
        onOpen(payout);
      }}
      pressOpens="menu"
      subtitle={`${payout.bankName} ••${payout.accountNumberLast4} · ${formatDate(payout.requestedAt)}`}
      title={payout.organization.name}
      value={formatMoney(payout.amount)}
    />
  );
}
