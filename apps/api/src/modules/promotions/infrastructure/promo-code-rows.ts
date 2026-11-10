import type { PromoCodeInput, PromoDiscountType, PromoState } from '@mela/contracts';
import type { Prisma } from '@mela/db';

import { isForeignKeyViolation, isUniqueViolation } from '#core/database/prisma-errors.js';

import {
  PromoCodeTakenError,
  PromoLimitTooLowError,
  PromoTicketNotInEventError,
} from '../domain/promo-errors.js';

const WITHIN_LIMIT_CONSTRAINT = 'promo_code_uses_within_limit';

export type PromoCodeRecord = {
  id: string;
  code: string;
  discountType: PromoDiscountType;
  value: number;
  currency: string;
  ticketTypeIds: string[];
  startsAt: Date | null;
  endsAt: Date | null;
  maxUses: number | null;
  maxPerCustomer: number | null;
  isActive: boolean;
  used: number;
  batchName: string | null;
  version: number;
};

export type PromoCodeRow = Omit<PromoCodeRecord, 'ticketTypeIds'> & {
  tickets: { ticketTypeId: string }[];
};

export function toRecord({ tickets, ...row }: PromoCodeRow): PromoCodeRecord {
  const { id, code, discountType, value, currency, startsAt, endsAt } = row;
  const { maxUses, maxPerCustomer, isActive, used, batchName, version } = row;

  return {
    id,
    code,
    discountType,
    value,
    currency,
    startsAt,
    endsAt,
    maxUses,
    maxPerCustomer,
    isActive,
    used,
    batchName,
    version,
    ticketTypeIds: tickets.map(({ ticketTypeId }) => ticketTypeId),
  };
}

const toDate = (value: string | null) => (value === null ? null : new Date(value));

type PromoTerms = Omit<PromoCodeInput, 'code'>;

export function termsColumns(input: PromoTerms) {
  const { discountType, value, currency, maxUses, maxPerCustomer, isActive } = input;

  return {
    discountType,
    value,
    currency,
    maxUses,
    maxPerCustomer,
    isActive,
    startsAt: toDate(input.startsAt),
    endsAt: toDate(input.endsAt),
  };
}

export const columnsOf = (input: PromoCodeInput) => ({ ...termsColumns(input), code: input.code });

/** The same order as `promoState`, so a filter and a code's label can't disagree. */
export function stateFilter(
  state: PromoState,
  now: Date,
  maxUses: Prisma.FieldRef<'PromoCode', 'Int'>,
): Prisma.PromoCodeWhereInput {
  const notEnded = { OR: [{ endsAt: null }, { endsAt: { gt: now } }] };
  const notUsedUp = { OR: [{ maxUses: null }, { used: { lt: maxUses } }] };

  switch (state) {
    case 'PAUSED':
      return { isActive: false };
    case 'ENDED':
      return { isActive: true, endsAt: { lte: now } };
    case 'USED_UP':
      return { isActive: true, used: { gte: maxUses }, AND: [notEnded] };
    case 'SCHEDULED':
      return { isActive: true, startsAt: { gt: now }, AND: [notEnded, notUsedUp] };
    case 'ACTIVE':
      return {
        isActive: true,
        AND: [notEnded, notUsedUp, { OR: [{ startsAt: null }, { startsAt: { lte: now } }] }],
      };
  }
}

/**
 * The three ways a promo write can fail in the database, as the errors the API answers with. Its
 * caller owns the transaction, so it is the caller that catches and asks for the translation.
 */
export function asPromoWriteError(error: unknown): unknown {
  if (isUniqueViolation(error)) {
    return new PromoCodeTakenError();
  }

  if (isForeignKeyViolation(error)) {
    return new PromoTicketNotInEventError();
  }

  return String(error).includes(WITHIN_LIMIT_CONSTRAINT) ? new PromoLimitTooLowError() : error;
}

/** What an audit entry records about a code: the only two fields a report can't do without. */
export const termsOf = ({
  discountType,
  value,
}: Pick<PromoCodeRecord, 'discountType' | 'value'>) => ({
  discountType,
  value: String(value),
});
