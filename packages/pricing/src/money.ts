/**
 * An amount of money. `amountMinor` is an integer in the currency's smallest unit, such as pence.
 *
 * The currency is a type parameter so a caller that knows which one it has keeps that knowledge:
 * `inCurrency('GBP')` makes `Money<'GBP'>`, which satisfies the `moneySchema` shape the API
 * answers with, where the currency is one of `SUPPORTED_CURRENCIES` rather than any string.
 */
export type Money<Currency extends string = string> = {
  readonly amountMinor: number;
  readonly currency: Currency;
};

const ISO_4217_CODE = /^[A-Z]{3}$/;

export function money<Currency extends string>(
  amountMinor: number,
  currency: Currency,
): Money<Currency> {
  if (!Number.isSafeInteger(amountMinor)) {
    throw new RangeError(`Money must be a safe integer of minor units, got ${amountMinor}`);
  }
  if (!ISO_4217_CODE.test(currency)) {
    throw new RangeError(`Money needs an ISO 4217 currency code, got "${currency}"`);
  }

  return { amountMinor, currency };
}

/**
 * A maker for a run of amounts in one currency, which is how a row of minor units out of the
 * database reads: the currency is decided once, then each column becomes `Money`. `bigint` is
 * accepted because that is what a SQL `SUM` returns, and `money` then refuses anything that has
 * lost precision on the way to a number rather than quietly reporting a wrong total.
 */
export function inCurrency<Currency extends string>(
  currency: Currency,
): (amountMinor: number | bigint) => Money<Currency> {
  return (amountMinor) => money(Number(amountMinor), currency);
}

export function addMoney(a: Money, b: Money): Money {
  if (a.currency !== b.currency) {
    throw new TypeError(`Can't add ${a.currency} to ${b.currency}`);
  }

  return money(a.amountMinor + b.amountMinor, a.currency);
}

/**
 * One of `count` equal shares of `total` minor units, for `position` from 0 to `count - 1`, such as
 * one ticket's part of a line's discount when a refund gives back some of the line. The shares
 * differ by at most one unit, the later ones take the remainder, and together they are exactly
 * `total`, so refunding every share of a line gives back what was paid for it.
 */
export function shareOf(total: number, count: number, position: number): number {
  return Math.floor((total * (position + 1)) / count) - Math.floor((total * position) / count);
}
