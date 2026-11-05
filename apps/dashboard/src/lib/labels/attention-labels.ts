import { ArrowUturnCcwLeft, CircleExclamation, Clock, Pause, Ticket } from '@gravity-ui/icons';
import type { AttentionItem, AttentionKind } from '@ticketpulse/contracts';
import { formatMoney } from '@ticketpulse/i18n';
import type { Route } from 'next';

import { eventHref, type NavIcon } from '../navigation';

export const ATTENTION_ICONS: Record<AttentionKind, NavIcon> = {
  REFUNDS_OWED: ArrowUturnCcwLeft,
  PUBLISH_FAILED: CircleExclamation,
  LOW_STOCK: CircleExclamation,
  SALES_ENDING: Clock,
  SOLD_OUT: Ticket,
  PAUSED: Pause,
};

export function describeAttention({ kind, available, orders, amount }: AttentionItem): string {
  switch (kind) {
    case 'REFUNDS_OWED':
      return `Cancelled: ${amount ? formatMoney(amount) : ''} owed on ${String(orders ?? 0)} ${orders === 1 ? 'order' : 'orders'}`;
    case 'PUBLISH_FAILED':
      return 'Didn’t publish as scheduled';
    case 'LOW_STOCK':
      return `Only ${available.toLocaleString('en-GB')} left`;
    case 'SALES_ENDING':
      return 'Sales end within a week';
    case 'SOLD_OUT':
      return 'Sold out';
    case 'PAUSED':
      return 'Sales are paused';
  }
}

/** Where to act on it: the board for a ticket, and the event's own page for the whole event. */
export function attentionHref(item: AttentionItem): Route {
  return eventHref({ slug: item.eventSlug }, item.ticketTypeId ? '/tickets' : '');
}

/** The line's heading: the ticket it's about, or the event. */
export function attentionTitle(item: AttentionItem): string {
  return item.ticketName ?? item.eventName;
}
