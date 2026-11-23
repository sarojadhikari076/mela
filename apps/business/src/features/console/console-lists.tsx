import {
  ORDER_STATUS_LABELS,
  type DoorFeesOwed,
  type OrganizerCheckRow,
  type OrganizerCheckStatus,
  type PlatformComplaint,
  type PlatformEvent,
  type PlatformOrder,
  type PlatformPayout,
  type RefundByHand,
} from '@mela/contracts';
import {
  CHECK_STATUS_LABELS,
  COMPLAINT_CATEGORY_LABELS,
  COMPLAINT_STATUS_LABELS,
  formatDate,
  formatMoney,
  PAYMENT_PROVIDER_LABELS,
} from '@mela/i18n';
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

const CHECK_COLORS = {
  DRAFT: 'default',
  SUBMITTED: 'warning',
  CHANGES_REQUESTED: 'warning',
  APPROVED: 'success',
  REJECTED: 'danger',
} as const satisfies Record<OrganizerCheckStatus, 'success' | 'warning' | 'danger' | 'default'>;

type CheckLineProps = {
  check: OrganizerCheckRow;
  /** Its state at the end, where the list isn't already one state. */
  isStateShown: boolean;
  onOpen: (check: OrganizerCheckRow) => void;
};

/** One organiser's check: who they say they are, their organisation, and where it stands. */
export function CheckLine({ check, isStateShown, onOpen }: CheckLineProps) {
  return (
    <ListRow
      onPress={() => {
        onOpen(check);
      }}
      subtitle={[
        check.organization.name,
        check.kind === 'COMPANY' ? 'Company' : 'Person',
        check.submittedAt === null ? null : formatDate(check.submittedAt),
      ]
        .filter((part) => part !== null)
        .join(' · ')}
      title={check.legalName === '' ? check.organization.name : check.legalName}
      trailing={
        isStateShown ? (
          <Chip color={CHECK_COLORS[check.status]} size="sm" variant="soft">
            {CHECK_STATUS_LABELS[check.status]}
          </Chip>
        ) : undefined
      }
    />
  );
}

type ComplaintLineProps = {
  complaint: PlatformComplaint;
  onOpen: (complaint: PlatformComplaint) => void;
};

/** One complaint: its reference and who wrote, what about, who has it, and if it's overdue. */
export function ComplaintLine({ complaint, onOpen }: ComplaintLineProps) {
  return (
    <ListRow
      onPress={() => {
        onOpen(complaint);
      }}
      subtitle={[
        COMPLAINT_CATEGORY_LABELS[complaint.category],
        complaint.organizationName,
        complaint.assigneeName ?? 'Nobody has it',
      ]
        .filter((part) => part !== null)
        .join(' · ')}
      title={`${complaint.reference} · ${complaint.name}`}
      trailing={
        complaint.isOverdue && complaint.status !== 'RESOLVED' ? (
          <Chip color="danger" size="sm" variant="soft">
            Overdue
          </Chip>
        ) : (
          <Chip
            color={complaint.status === 'RESOLVED' ? 'success' : 'default'}
            size="sm"
            variant="soft"
          >
            {COMPLAINT_STATUS_LABELS[complaint.status]}
          </Chip>
        )
      }
    />
  );
}

type DoorFeeLineProps = { owed: DoorFeesOwed; onOpen: (owed: DoorFeesOwed) => void };

/** What one organisation owes Mela for its door sales in one currency, and since when. */
export function DoorFeeLine({ owed, onOpen }: DoorFeeLineProps) {
  return (
    <ListRow
      onPress={() => {
        onOpen(owed);
      }}
      pressOpens="menu"
      subtitle={`${String(owed.sales)} ${owed.sales === 1 ? 'sale' : 'sales'} · since ${formatDate(owed.oldestSaleAt)}`}
      title={owed.organization.name}
      value={formatMoney(owed.amount)}
    />
  );
}

type ConsoleOrderLineProps = { order: PlatformOrder; onOpen: (order: PlatformOrder) => void };

/** One order anywhere on Mela: its code and buyer, its event and organiser, what was paid. */
export function ConsoleOrderLine({ order, onOpen }: ConsoleOrderLineProps) {
  return (
    <ListRow
      onPress={() => {
        onOpen(order);
      }}
      pressOpens="menu"
      subtitle={`${order.eventName} · ${order.organizationName}`}
      title={`${order.code} · ${order.buyerName}`}
      value={formatMoney(order.total)}
      valueDetail={
        order.status === 'PAID' ? formatDate(order.paidAt) : ORDER_STATUS_LABELS[order.status]
      }
    />
  );
}
