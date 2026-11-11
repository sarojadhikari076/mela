import { ArrowUturnCcwLeft, CircleExclamation, Clock, Pause, Ticket } from '@gravity-ui/icons';
import type { AttentionItem, AttentionKind } from '@mela/contracts';
import { formatMoney } from '@mela/i18n';
import type { Route } from 'next';
import type { useTranslations } from 'next-intl';

import { eventHref, type NavIcon } from '../navigation';

export const ATTENTION_ICONS: Record<AttentionKind, NavIcon> = {
  REFUNDS_OWED: ArrowUturnCcwLeft,
  PUBLISH_FAILED: CircleExclamation,
  LOW_STOCK: CircleExclamation,
  SALES_ENDING: Clock,
  SOLD_OUT: Ticket,
  PAUSED: Pause,
};

/** The `attention` messages, from `useTranslations` or `getTranslations`, which type alike. */
export type AttentionWords = ReturnType<typeof useTranslations<'attention'>>;

/** What needs doing, in the account's language (decision 442). Amounts stay as receipts write them. */
export function describeAttention(
  { kind, available, orders, amount }: AttentionItem,
  t: AttentionWords,
): string {
  switch (kind) {
    case 'REFUNDS_OWED':
      return t('REFUNDS_OWED', { amount: amount ? formatMoney(amount) : '', orders: orders ?? 0 });
    case 'LOW_STOCK':
      return t('LOW_STOCK', { available });
    default:
      return t(kind);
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
