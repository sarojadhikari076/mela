import { createHmac } from 'node:crypto';

import type { PromoDiscountType, PromoState } from '@mela/contracts';
import type { Discount } from '@mela/pricing';

export type PromoFacts = {
  isActive: boolean;
  startsAt: Date | null;
  endsAt: Date | null;
  maxUses: number | null;
  used: number;
};

/** Worked out live, because it changes with the clock and with every use. */
export function promoState(
  { isActive, startsAt, endsAt, maxUses, used }: PromoFacts,
  now: Date,
): PromoState {
  if (!isActive) {
    return 'PAUSED';
  }

  if (endsAt && now >= endsAt) {
    return 'ENDED';
  }

  if (maxUses !== null && used >= maxUses) {
    return 'USED_UP';
  }

  return startsAt && now < startsAt ? 'SCHEDULED' : 'ACTIVE';
}

export function isRedeemable(facts: PromoFacts, now: Date): boolean {
  return promoState(facts, now) === 'ACTIVE';
}

/** Which tickets in a basket get the discount. An empty list on the code means all of them. */
export function appliesTo(codeTicketIds: readonly string[], basketIds: readonly string[]) {
  return codeTicketIds.length === 0
    ? [...basketIds]
    : basketIds.filter((id) => codeTicketIds.includes(id));
}

export function discountOf(type: PromoDiscountType, value: number): Discount {
  return type === 'PERCENT'
    ? { type: 'PERCENT', percentBp: value }
    : { type: 'FIXED', amountMinor: value };
}

/**
 * Enough to tell two buyers apart, with no address stored in this module. Keyed (decision 567): a
 * plain SHA-256 of an email is reversed by a dictionary of addresses, and a table of them would
 * hand over who bought with which code. With the signing secret as the key, a leaked row is not.
 */
export function customerHash(email: string, secret: string): string {
  return createHmac('sha256', secret)
    .update(`promo-customer:${email.trim().toLowerCase()}`)
    .digest('hex');
}

/** A buyer who hasn't given an email yet is nobody else, until they do. */
export function provisionalCustomerHash(checkoutId: string, secret: string): string {
  return customerHash(`checkout:${checkoutId}`, secret);
}

/**
 * A code limited to tickets that didn't carry over is dropped. With none left it would read as
 * "every ticket", and quietly discount things the organiser never chose.
 */
export function copyableCodes<Code extends { ticketTypeIds: string[] }>(
  codes: readonly Code[],
  copiedTicketIds: ReadonlySet<string>,
): Code[] {
  return codes.flatMap((code) => {
    const ticketTypeIds = code.ticketTypeIds.filter((id) => copiedTicketIds.has(id));

    return code.ticketTypeIds.length > 0 && ticketTypeIds.length === 0
      ? []
      : [{ ...code, ticketTypeIds }];
  });
}

export type PromoCodeTerms = { code: string; discountType: PromoDiscountType; value: number };

/**
 * What a code gives away. Changing any of it on a code someone has already spent would rewrite
 * history, so a used code is locked to the terms it was spent on.
 */
export function changesTerms(before: PromoCodeTerms, after: PromoCodeTerms): boolean {
  return (
    before.code !== after.code ||
    before.discountType !== after.discountType ||
    before.value !== after.value
  );
}
