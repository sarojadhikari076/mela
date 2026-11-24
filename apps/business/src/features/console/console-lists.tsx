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
  formatDate,
  formatMoney,
  PAYMENT_PROVIDER_LABELS,
} from '@mela/i18n';
import { ListRow, type RowTone } from '@mela/native/ui/row';
import type { RowMenu } from '@mela/native/ui/row-actions';

import type { ListTotal } from '../../shared/paging';

/**
 * What a console list says over its rows (decision 1082), in the console's own English: "128
 * events", or "10,000+ events" where the count stopped at the API's cap.
 */
export function countWords(
  page: ListTotal | undefined,
  one: string,
  many: string,
): string | undefined {
  if (page === undefined) {
    return undefined;
  }

  const count = page.total.toLocaleString('en');

  return page.isTotalCapped === true
    ? `${count}+ ${many}`
    : `${count} ${page.total === 1 ? one : many}`;
}

type EventLineProps = {
  event: PlatformEvent;
  onOpen: (event: PlatformEvent) => void;
  /** A long press's menu, the same actions as the tap's (decision 1082). */
  menu?: RowMenu;
};

/**
 * One event as the console's events table lists it (decision 1029): its name, its organiser and
 * where and when, and what it has sold. Its listing is the list's own filter, so not said again.
 */
export function EventLine({ event, onOpen, menu }: EventLineProps) {
  return (
    <ListRow
      accessibilityLabel={`${event.name}, actions`}
      menu={menu}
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
  // Where it stands leads the line, in its colour (decision 1080), not a chip at its end.
  const stateWord = isWaiting ? due.text : refund.status === 'SUCCEEDED' ? 'Sent' : 'Not sent';
  const tone: RowTone = isWaiting
    ? due.isLate
      ? 'danger'
      : 'warning'
    : refund.status === 'SUCCEEDED'
      ? 'success'
      : 'danger';

  return (
    <ListRow
      accessibilityLabel={`${refund.order.code}, refund actions`}
      onPress={() => {
        onOpen(refund);
      }}
      pressOpens="menu"
      subtitle={[
        stateWord,
        refund.buyer.name,
        PAYMENT_PROVIDER_LABELS[refund.provider],
        refund.event.name,
      ].join(' · ')}
      subtitleTone={tone}
      title={`${formatMoney(refund.amount)} · ${refund.order.code}`}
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

const CHECK_TONES = {
  DRAFT: 'muted',
  SUBMITTED: 'warning',
  CHANGES_REQUESTED: 'warning',
  APPROVED: 'success',
  REJECTED: 'danger',
} as const satisfies Record<OrganizerCheckStatus, RowTone>;

type CheckLineProps = {
  check: OrganizerCheckRow;
  /** Its state leading the line, where the list isn't already one state. */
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
        isStateShown ? CHECK_STATUS_LABELS[check.status] : null,
        check.organization.name,
        check.kind === 'COMPANY' ? 'Company' : 'Person',
        check.submittedAt === null ? null : formatDate(check.submittedAt),
      ]
        .filter((part) => part !== null)
        .join(' · ')}
      subtitleTone={isStateShown ? CHECK_TONES[check.status] : 'muted'}
      title={check.legalName === '' ? check.organization.name : check.legalName}
    />
  );
}

type ComplaintLineProps = {
  complaint: PlatformComplaint;
  onOpen: (complaint: PlatformComplaint) => void;
};

/**
 * One complaint: its reference and who wrote, what about, who has it. Overdue or resolved leads the
 * line as a word, as an open one says nothing (decision 1080).
 */
export function ComplaintLine({ complaint, onOpen }: ComplaintLineProps) {
  const isLate = complaint.isOverdue && complaint.status !== 'RESOLVED';

  return (
    <ListRow
      onPress={() => {
        onOpen(complaint);
      }}
      subtitle={[
        isLate ? 'Overdue' : complaint.status === 'RESOLVED' ? 'Resolved' : null,
        COMPLAINT_CATEGORY_LABELS[complaint.category],
        complaint.organizationName,
        complaint.assigneeName ?? 'Nobody has it',
      ]
        .filter((part) => part !== null)
        .join(' · ')}
      subtitleTone={isLate ? 'danger' : complaint.status === 'RESOLVED' ? 'success' : 'muted'}
      title={`${complaint.reference} · ${complaint.name}`}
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

type ConsoleOrderLineProps = {
  order: PlatformOrder;
  onOpen: (order: PlatformOrder) => void;
  /** A long press's menu, the same action as the tap's (decision 1082). */
  menu?: RowMenu;
};

/** One order anywhere on Mela: its code and buyer, its event and organiser, what was paid. */
export function ConsoleOrderLine({ order, onOpen, menu }: ConsoleOrderLineProps) {
  return (
    <ListRow
      menu={menu}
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
