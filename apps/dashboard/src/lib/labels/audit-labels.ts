import { DEFAULT_CURRENCY, SUPPORTED_CURRENCIES } from '@mela/contracts';
import {
  type AuditCategory,
  type AuditEntry,
  FEE_MODES,
  ORGANIZATION_ROLE_LABELS,
  organizationRoleSchema,
  PAYOUT_STATUSES,
  type PayoutStatus,
} from '@mela/contracts';
import { formatMoney } from '@mela/i18n';

import { EVENT_STATUS_LABELS, FEE_MODE_LABELS } from './event-status';

export const AUDIT_CATEGORY_LABELS: Record<AuditCategory, string> = {
  TEAM: 'Team',
  EVENTS: 'Events',
  PROMOTIONS: 'Promotions',
  ORDERS: 'Orders',
  SETTINGS: 'Settings',
};

/** Old entries keep whatever was true then, so a role since retired still reads as written. */
function roleName(role: string | undefined): string {
  const known = organizationRoleSchema.safeParse(role);

  return known.success ? ORGANIZATION_ROLE_LABELS[known.data] : (role ?? 'unknown');
}

const PAYOUT_NAMES: Record<PayoutStatus, string> = {
  NOT_CONNECTED: 'not connected',
  ACTION_NEEDED: 'needing details',
  IN_REVIEW: 'in review',
  ACTIVE: 'active',
  DISCONNECTED: 'disconnected',
};

function payoutName(values: AuditEntry['before']): string {
  const status = PAYOUT_STATUSES.find((candidate) => candidate === values?.status);

  return status ? PAYOUT_NAMES[status] : 'unknown';
}

/**
 * In the currency the entry names. Entries written before refunds recorded one are pounds, the only
 * currency anything had been sold in then.
 */
function moneyName(values: AuditEntry['after']): string {
  const currency =
    SUPPORTED_CURRENCIES.find((known) => known === values?.currency) ?? DEFAULT_CURRENCY;

  return formatMoney({ amountMinor: Number(values?.amountMinor ?? 0), currency });
}

const EXPORT_NAMES: Record<string, [one: string, many: string]> = {
  orders: ['order', 'orders'],
  attendees: ['attendee', 'attendees'],
  guests: ['guest', 'guests'],
  sales: ['event’s sales', 'events’ sales'],
};

function exportName(values: AuditEntry['after']): string {
  const rows = Number(values?.rows ?? 0);
  const [one, many] = EXPORT_NAMES[values?.export ?? ''] ?? ['row', 'rows'];

  return `${rows.toLocaleString('en-GB')} ${rows === 1 ? one : many}`;
}

function vatName(values: AuditEntry['before']): string {
  const rate = Number(values?.vatRateBp ?? 0) / 100;

  return values?.vatNumber === 'Not registered'
    ? 'not registered'
    : `${values?.vatNumber ?? 'unknown'} at ${String(rate)}%`;
}

function feeModeName(mode: string | undefined): string {
  const known = FEE_MODES.find((feeMode) => feeMode === mode);

  return known ? FEE_MODE_LABELS[known].toLowerCase() : (mode ?? 'unknown');
}

const GUEST_FIELD_LABELS: Record<string, string> = {
  firstName: 'first name',
  lastName: 'last name',
  email: 'email',
  note: 'note',
};

function guestFields(fields: string | undefined): string {
  return (
    (fields ?? '')
      .split(', ')
      .filter(Boolean)
      .map((field) => GUEST_FIELD_LABELS[field] ?? field)
      .join(', ') || 'details'
  );
}

/** What a person would say happened. Text only, so a name can't inject anything. */
export function describeAuditEntry({ action, targetLabel, before, after }: AuditEntry): string {
  switch (action) {
    case 'MEMBER_ROLE_CHANGED':
      return `Changed ${targetLabel}'s role from ${roleName(before?.role)} to ${roleName(after?.role)}`;
    case 'MEMBER_REMOVED':
      return `Removed ${targetLabel} from the team (${roleName(before?.role)})`;
    case 'INVITATION_SENT':
      return `Invited ${targetLabel} as ${roleName(after?.role)}`;
    case 'INVITATION_RESENT':
      return `Sent a new invitation to ${targetLabel}`;
    case 'INVITATION_WITHDRAWN':
      return `Withdrew the invitation to ${targetLabel}`;
    case 'INVITATION_ACCEPTED':
      return `Joined as ${roleName(after?.role)}, using an invitation to ${targetLabel}`;
    case 'EVENT_PUBLISHED':
      return `Published ${targetLabel}`;
    case 'EVENT_UNPUBLISHED':
      return `Moved ${targetLabel} back to ${EVENT_STATUS_LABELS.DRAFT.toLowerCase()}`;
    case 'EVENT_CANCELLED':
      return `Cancelled ${targetLabel}`;
    case 'EVENT_ARCHIVED':
      return `Archived ${targetLabel}`;
    case 'PROMO_CODE_CREATED':
      return `Created promo code ${targetLabel}`;
    case 'PROMO_CODE_CHANGED':
      return `Changed promo code ${targetLabel}`;
    case 'PROMO_CODE_DELETED':
      return `Deleted promo code ${targetLabel}`;
    case 'PROMO_BATCH_GENERATED':
      return `Generated ${after?.quantity ?? ''} codes in ${targetLabel}`.replace('  ', ' ');
    case 'PROMO_BATCH_PAUSED':
      return `Paused every code in ${targetLabel}`;
    case 'PROMO_BATCH_RESUMED':
      return `Resumed every code in ${targetLabel}`;
    case 'EVENT_DUPLICATED':
      return `Duplicated ${before?.copiedFrom ?? 'an event'} as ${targetLabel}`;
    case 'EVENT_FEE_MODE_CHANGED':
      return `Changed the fee on ${targetLabel} from ${feeModeName(before?.feeMode)} to ${feeModeName(after?.feeMode)}`;
    case 'EVENT_PUBLISH_SCHEDULED':
      return before?.publishAt
        ? `Changed when ${targetLabel} publishes`
        : `Scheduled ${targetLabel} to publish`;
    case 'EVENT_PUBLISH_UNSCHEDULED':
      return `Cancelled the scheduled publish of ${targetLabel}`;
    case 'EVENT_PUBLISH_FAILED':
      return `Couldn't publish ${targetLabel} as scheduled, because it wasn't ready`;
    case 'ORDER_REFUNDED':
      return `Refunded ${moneyName(after)} on ${targetLabel}`;
    case 'ORDER_REFUND_FAILED':
      return `A refund of ${moneyName(after)} on ${targetLabel} failed: ${after?.reason ?? 'no reason given'}`;
    case 'ORDER_CANCELLED':
      return `Cancelled order ${targetLabel}`;
    case 'ORDER_BUYER_CHANGED':
      return `Changed the buyer's ${after?.fields ?? 'details'} on ${targetLabel}`;
    case 'ORDER_EMAIL_RESENT':
      return `Sent the tickets for ${targetLabel} again`;
    case 'ORDER_TICKETS_DOWNLOADED':
      return `Downloaded the tickets for ${targetLabel}`;
    case 'DATA_EXPORTED':
      return `Downloaded ${exportName(after)} for ${targetLabel}`;
    case 'ORDER_ATTENDEE_CHANGED':
      return `Changed the ${after?.fields ?? 'details'} on ticket ${after?.ticket ?? ''} of ${targetLabel}`;
    case 'ORDER_ATTENDEE_EMAIL_SENT':
      return `Sent ticket ${after?.ticket ?? ''} of ${targetLabel} to its holder`;
    case 'EVENT_STAFF_ASSIGNED':
      return `Assigned ${after?.person ?? 'someone'} to the door at ${targetLabel}`;
    case 'EVENT_STAFF_REMOVED':
      return `Took ${before?.person ?? 'someone'} off the door at ${targetLabel}`;
    case 'GATE_CREATED':
      return `Added the ${after?.name ?? ''} gate to ${targetLabel}`;
    case 'GATE_CHANGED':
      return `Changed the ${after?.name ?? ''} gate on ${targetLabel}`;
    case 'GATE_ARCHIVED':
      return `Closed the ${before?.name ?? ''} gate on ${targetLabel}`;
    case 'REFUND_RUN_STARTED':
      return `Started refunding everyone for ${targetLabel}`;
    case 'REFUND_RUN_RETRIED':
      return `Retried the failed refunds for ${targetLabel}`;
    case 'GUEST_ADDED':
      return `Added ${targetLabel} to the guest list for ${after?.event ?? 'an event'}, with ${after?.quantity === '1' ? '1 ticket' : `${after?.quantity ?? ''} tickets`}`;
    case 'GUEST_CHANGED':
      return `Changed guest ${targetLabel}'s ${guestFields(after?.fields)}`;
    case 'GUEST_REVOKED':
      return `Took ${targetLabel} off the guest list`;
    case 'GUESTS_IMPORTED':
      return `Imported ${after?.guests ?? ''} guests from ${targetLabel} to ${after?.event ?? 'an event'}, skipping ${after?.skipped ?? '0'} rows`;
    case 'ORGANIZATION_RENAMED':
      return `Renamed the organisation from ${before?.name ?? ''} to ${after?.name ?? ''}`;
    case 'ORGANIZATION_BRAND_CHANGED':
      return `Changed the brand colour from ${before?.brandColor ?? ''} to ${after?.brandColor ?? ''}`;
    case 'ORGANIZATION_CURRENCY_CHANGED':
      return `Changed the currency for new events from ${before?.currency ?? ''} to ${after?.currency ?? ''}`;
    case 'VAT_SETTINGS_CHANGED':
      return `Changed the VAT settings from ${vatName(before)} to ${vatName(after)}`;
    case 'PAYOUTS_CONNECTED':
      return `Started connecting Stripe for ${targetLabel}`;
    case 'PAYOUTS_STATUS_CHANGED':
      return `Payouts for ${targetLabel} changed from ${payoutName(before)} to ${payoutName(after)}`;
  }
}
