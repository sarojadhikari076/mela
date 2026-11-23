import {
  type AuditAction,
  type AuditEntry,
  DEFAULT_CURRENCY,
  FEE_MODES,
  ORGANIZATION_OFFERS,
  organizationRoleSchema,
  PAYOUT_STATUSES,
  SUPPORTED_CURRENCIES,
} from '@mela/contracts';

import { formatMoney } from './format.js';

/**
 * One namespace's translator, from next-intl in the dashboard or use-intl in the apps. Both type
 * their keys, so it's declared as a method, whose parameters TypeScript checks either way round,
 * and each passes its own as it is.
 */
export type Translate = {
  // eslint-disable-next-line @typescript-eslint/method-signature-style -- checked both ways, on purpose
  translate(key: string, values?: Record<string, string | number | Date>): string;
}['translate'];

/** The `audit` messages, and the `roles` ones that name a member's role. */
export type AuditWords = { t: Translate; roles: Translate };

type Words = AuditWords;

type Values = AuditEntry['before'];

/** Old entries keep whatever was true then, so a role since retired still reads as written. */
function roleName(role: string | undefined, { t, roles }: Words): string {
  const known = organizationRoleSchema.safeParse(role);

  return known.success ? roles(known.data) : (role ?? t('unknown'));
}

function payoutName(values: Values, t: Translate): string {
  const status = PAYOUT_STATUSES.find((candidate) => candidate === values?.status);

  return status ? t(`payout.${status}`) : t('unknown');
}

/**
 * In the currency the entry names. Entries written before refunds recorded one are pounds, the only
 * currency anything had been sold in then.
 */
function moneyName(values: Values): string {
  const currency =
    SUPPORTED_CURRENCIES.find((known) => known === values?.currency) ?? DEFAULT_CURRENCY;

  return formatMoney({ amountMinor: Number(values?.amountMinor ?? 0), currency });
}

const EXPORTS = ['orders', 'attendees', 'guests', 'sales'] as const;

function exportName(values: Values, t: Translate): string {
  const kind = EXPORTS.find((known) => known === values?.export) ?? 'rows';

  return t('exportRows', { kind, count: Number(values?.rows ?? 0) });
}

function vatName(values: Values, t: Translate): string {
  return values?.vatNumber === 'Not registered'
    ? t('vatNotRegistered')
    : t('vatAt', {
        number: values?.vatNumber ?? t('unknown'),
        rate: Number(values?.vatRateBp ?? 0) / 100,
      });
}

function feeModeName(mode: string | undefined, t: Translate): string {
  const known = FEE_MODES.find((feeMode) => feeMode === mode);

  return known ? t(`feeMode.${known}`) : (mode ?? t('unknown'));
}

function offersName(offers: string | undefined, t: Translate): string {
  const known = ORGANIZATION_OFFERS.find((offer) => offer === offers);

  return known ? t(`offers.${known}`) : (offers ?? t('unknown'));
}

const GUEST_FIELDS = ['firstName', 'lastName', 'email', 'note'] as const;

function guestFields(fields: string | undefined, t: Translate): string {
  return (
    (fields ?? '')
      .split(', ')
      .filter(Boolean)
      .map((field) => {
        const known = GUEST_FIELDS.find((guestField) => guestField === field);

        return known ? t(`guestField.${known}`) : field;
      })
      .join(', ') || t('details')
  );
}

type Describe = (entry: AuditEntry, words: Words) => string;

/** One sentence per action, each with the values its message takes. */
const DESCRIBE: Record<AuditAction, Describe> = {
  MEMBER_ROLE_CHANGED: ({ targetLabel, before, after }, words) =>
    words.t('action.MEMBER_ROLE_CHANGED', {
      target: targetLabel,
      from: roleName(before?.role, words),
      to: roleName(after?.role, words),
    }),
  MEMBER_REMOVED: ({ targetLabel, before }, words) =>
    words.t('action.MEMBER_REMOVED', { target: targetLabel, role: roleName(before?.role, words) }),
  ACCOUNT_DELETED: ({ targetLabel, before }, words) =>
    words.t('action.ACCOUNT_DELETED', { target: targetLabel, role: roleName(before?.role, words) }),
  MEMBER_LEFT: ({ targetLabel, before }, words) =>
    words.t('action.MEMBER_LEFT', { target: targetLabel, role: roleName(before?.role, words) }),
  INVITATION_SENT: ({ targetLabel, after }, words) =>
    words.t('action.INVITATION_SENT', { target: targetLabel, role: roleName(after?.role, words) }),
  INVITATION_RESENT: ({ targetLabel }, { t }) =>
    t('action.INVITATION_RESENT', { target: targetLabel }),
  INVITATION_WITHDRAWN: ({ targetLabel }, { t }) =>
    t('action.INVITATION_WITHDRAWN', { target: targetLabel }),
  INVITATION_ACCEPTED: ({ targetLabel, after }, words) =>
    words.t('action.INVITATION_ACCEPTED', {
      target: targetLabel,
      role: roleName(after?.role, words),
    }),
  EVENT_PUBLISHED: ({ targetLabel }, { t }) => t('action.EVENT_PUBLISHED', { target: targetLabel }),
  EVENT_UNPUBLISHED: ({ targetLabel }, { t }) =>
    t('action.EVENT_UNPUBLISHED', { target: targetLabel }),
  EVENT_CANCELLED: ({ targetLabel }, { t }) => t('action.EVENT_CANCELLED', { target: targetLabel }),
  EVENT_ARCHIVED: ({ targetLabel }, { t }) => t('action.EVENT_ARCHIVED', { target: targetLabel }),
  PROMO_CODE_CREATED: ({ targetLabel }, { t }) =>
    t('action.PROMO_CODE_CREATED', { target: targetLabel }),
  PROMO_CODE_CHANGED: ({ targetLabel }, { t }) =>
    t('action.PROMO_CODE_CHANGED', { target: targetLabel }),
  PROMO_CODE_DELETED: ({ targetLabel }, { t }) =>
    t('action.PROMO_CODE_DELETED', { target: targetLabel }),
  PROMO_BATCH_GENERATED: ({ targetLabel, after }, { t }) =>
    after?.quantity
      ? t('action.PROMO_BATCH_GENERATED', { target: targetLabel, count: Number(after.quantity) })
      : t('action.PROMO_BATCH_GENERATED_SOME', { target: targetLabel }),
  PROMO_BATCH_PAUSED: ({ targetLabel }, { t }) =>
    t('action.PROMO_BATCH_PAUSED', { target: targetLabel }),
  PROMO_BATCH_RESUMED: ({ targetLabel }, { t }) =>
    t('action.PROMO_BATCH_RESUMED', { target: targetLabel }),
  EVENT_DUPLICATED: ({ targetLabel, before }, { t }) =>
    t('action.EVENT_DUPLICATED', {
      target: targetLabel,
      source: before?.copiedFrom ?? t('anEvent'),
    }),
  EVENT_FEE_MODE_CHANGED: ({ targetLabel, before, after }, { t }) =>
    t('action.EVENT_FEE_MODE_CHANGED', {
      target: targetLabel,
      from: feeModeName(before?.feeMode, t),
      to: feeModeName(after?.feeMode, t),
    }),
  EVENT_PUBLISH_SCHEDULED: ({ targetLabel, before }, { t }) =>
    t('action.EVENT_PUBLISH_SCHEDULED', {
      target: targetLabel,
      changed: before?.publishAt ? 'yes' : 'no',
    }),
  EVENT_PUBLISH_UNSCHEDULED: ({ targetLabel }, { t }) =>
    t('action.EVENT_PUBLISH_UNSCHEDULED', { target: targetLabel }),
  EVENT_PUBLISH_FAILED: ({ targetLabel }, { t }) =>
    t('action.EVENT_PUBLISH_FAILED', { target: targetLabel }),
  ORDER_REFUNDED: ({ targetLabel, after }, { t }) =>
    t('action.ORDER_REFUNDED', { target: targetLabel, amount: moneyName(after) }),
  ORDER_REFUND_FAILED: ({ targetLabel, after }, { t }) =>
    t('action.ORDER_REFUND_FAILED', {
      target: targetLabel,
      amount: moneyName(after),
      reason: after?.reason ?? t('noReason'),
    }),
  ORDER_CANCELLED: ({ targetLabel }, { t }) => t('action.ORDER_CANCELLED', { target: targetLabel }),
  ORDER_BUYER_CHANGED: ({ targetLabel, after }, { t }) =>
    t('action.ORDER_BUYER_CHANGED', {
      target: targetLabel,
      fields: after?.fields ?? t('details'),
    }),
  ORDER_EMAIL_RESENT: ({ targetLabel }, { t }) =>
    t('action.ORDER_EMAIL_RESENT', { target: targetLabel }),
  ORDER_TICKETS_DOWNLOADED: ({ targetLabel }, { t }) =>
    t('action.ORDER_TICKETS_DOWNLOADED', { target: targetLabel }),
  DATA_EXPORTED: ({ targetLabel, after }, { t }) =>
    t('action.DATA_EXPORTED', { target: targetLabel, rows: exportName(after, t) }),
  ORDER_ATTENDEE_CHANGED: ({ targetLabel, after }, { t }) =>
    t('action.ORDER_ATTENDEE_CHANGED', {
      target: targetLabel,
      fields: after?.fields ?? t('details'),
      ticket: after?.ticket ?? '',
    }),
  ORDER_ATTENDEE_EMAIL_SENT: ({ targetLabel, after }, { t }) =>
    t('action.ORDER_ATTENDEE_EMAIL_SENT', { target: targetLabel, ticket: after?.ticket ?? '' }),
  EVENT_STAFF_ASSIGNED: ({ targetLabel, after }, { t }) =>
    t('action.EVENT_STAFF_ASSIGNED', {
      target: targetLabel,
      person: after?.person ?? t('someone'),
    }),
  EVENT_STAFF_REMOVED: ({ targetLabel, before }, { t }) =>
    t('action.EVENT_STAFF_REMOVED', {
      target: targetLabel,
      person: before?.person ?? t('someone'),
    }),
  GATE_CREATED: ({ targetLabel, after }, { t }) =>
    t('action.GATE_CREATED', { target: targetLabel, name: after?.name ?? '' }),
  GATE_CHANGED: ({ targetLabel, after }, { t }) =>
    t('action.GATE_CHANGED', { target: targetLabel, name: after?.name ?? '' }),
  GATE_ARCHIVED: ({ targetLabel, before }, { t }) =>
    t('action.GATE_ARCHIVED', { target: targetLabel, name: before?.name ?? '' }),
  ALLOCATION_CHANGED: ({ targetLabel, before, after }, { t }) =>
    t('action.ALLOCATION_CHANGED', {
      target: targetLabel,
      before: Number(before?.quantity ?? 0),
      after: Number(after?.quantity ?? 0),
    }),
  REFUND_RUN_STARTED: ({ targetLabel }, { t }) =>
    t('action.REFUND_RUN_STARTED', { target: targetLabel }),
  REFUND_RUN_RETRIED: ({ targetLabel }, { t }) =>
    t('action.REFUND_RUN_RETRIED', { target: targetLabel }),
  GUEST_ADDED: ({ targetLabel, after }, { t }) =>
    t('action.GUEST_ADDED', {
      target: targetLabel,
      event: after?.event ?? t('anEvent'),
      count: Number(after?.quantity ?? 0),
    }),
  GUEST_CHANGED: ({ targetLabel, after }, { t }) =>
    t('action.GUEST_CHANGED', { target: targetLabel, fields: guestFields(after?.fields, t) }),
  GUEST_REVOKED: ({ targetLabel }, { t }) => t('action.GUEST_REVOKED', { target: targetLabel }),
  GUESTS_IMPORTED: ({ targetLabel, after }, { t }) =>
    t('action.GUESTS_IMPORTED', {
      target: targetLabel,
      event: after?.event ?? t('anEvent'),
      guests: Number(after?.guests ?? 0),
      skipped: Number(after?.skipped ?? 0),
    }),
  ORGANIZATION_RENAMED: ({ before, after }, { t }) =>
    t('action.ORGANIZATION_RENAMED', { from: before?.name ?? '', to: after?.name ?? '' }),
  ORGANIZATION_BRAND_CHANGED: ({ before, after }, { t }) =>
    t('action.ORGANIZATION_BRAND_CHANGED', {
      from: before?.brandColor ?? '',
      to: after?.brandColor ?? '',
    }),
  ORGANIZATION_CURRENCY_CHANGED: ({ before, after }, { t }) =>
    t('action.ORGANIZATION_CURRENCY_CHANGED', {
      from: before?.currency ?? '',
      to: after?.currency ?? '',
    }),
  ORGANIZATION_OFFERS_CHANGED: ({ before, after }, { t }) =>
    t('action.ORGANIZATION_OFFERS_CHANGED', {
      from: offersName(before?.offers, t),
      to: offersName(after?.offers, t),
    }),
  ORGANIZATION_COUNTRY_CHANGED: ({ before, after }, { t }) =>
    t('action.ORGANIZATION_COUNTRY_CHANGED', {
      from: before?.country ?? '',
      to: after?.country ?? '',
    }),
  ORGANIZATION_TIME_ZONE_CHANGED: ({ before, after }, { t }) =>
    t('action.ORGANIZATION_TIME_ZONE_CHANGED', {
      from: before?.timeZone ?? '',
      to: after?.timeZone ?? '',
    }),
  ORGANIZATION_CONTACT_CHANGED: (_, { t }) => t('action.ORGANIZATION_CONTACT_CHANGED'),
  ORGANISER_TERMS_ACCEPTED: ({ after }, { t }) =>
    t('action.ORGANISER_TERMS_ACCEPTED', { version: after?.termsVersion ?? '' }),
  PRICE_CARD_CHANGED: ({ after, targetLabel }, { t }) =>
    t('action.PRICE_CARD_CHANGED', {
      part: after?.part ?? '',
      change: after?.change ?? '',
      target: targetLabel,
    }),
  BOOKING_CHANGED: ({ after, targetLabel }, { t }) =>
    t('action.BOOKING_CHANGED', { change: after?.change ?? '', target: targetLabel }),
  BOOKING_MONEY_CHANGED: ({ after, targetLabel }, { t }) =>
    t('action.BOOKING_MONEY_CHANGED', { change: after?.change ?? '', target: targetLabel }),
  VAT_SETTINGS_CHANGED: ({ before, after }, { t }) =>
    t('action.VAT_SETTINGS_CHANGED', { from: vatName(before, t), to: vatName(after, t) }),
  PAYOUTS_CONNECTED: ({ targetLabel }, { t }) =>
    t('action.PAYOUTS_CONNECTED', { target: targetLabel }),
  PAYOUT_DETAILS_CHANGED: ({ after }, { t }) =>
    t('action.PAYOUT_DETAILS_CHANGED', { account: after?.account ?? '' }),
  PAYOUT_CHECK_SUBMITTED: (_entry, { t }) => t('action.PAYOUT_CHECK_SUBMITTED'),
  PAYOUT_REQUESTED: ({ after }, { t }) =>
    t('action.PAYOUT_REQUESTED', { amount: moneyName(after) }),
  PAYOUT_CANCELLED: ({ after }, { t }) =>
    t('action.PAYOUT_CANCELLED', { amount: moneyName(after) }),
  PAYOUTS_STATUS_CHANGED: ({ targetLabel, before, after }, { t }) =>
    t('action.PAYOUTS_STATUS_CHANGED', {
      target: targetLabel,
      from: payoutName(before, t),
      to: payoutName(after, t),
    }),
};

/**
 * What a person would say happened, in the reader's language (decision 442): the dashboard's
 * Activity and Mela Business's alike (decision 1021). Text only, so a name can't inject anything.
 */
export function describeAuditEntry(entry: AuditEntry, words: Words): string {
  return DESCRIBE[entry.action](entry, words);
}
