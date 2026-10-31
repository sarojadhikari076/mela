/** An amount of money. `amountMinor` is an integer in the currency's smallest unit, such as pence. */
export interface Money {
  readonly amountMinor: number;
  readonly currency: string;
}

const ISO_4217_CODE = /^[A-Z]{3}$/;

export function money(amountMinor: number, currency: string): Money {
  if (!Number.isSafeInteger(amountMinor)) {
    throw new RangeError(`Money must be a safe integer of minor units, got ${amountMinor}`);
  }
  if (!ISO_4217_CODE.test(currency)) {
    throw new RangeError(`Money needs an ISO 4217 currency code, got "${currency}"`);
  }

  return { amountMinor, currency };
}

export function addMoney(a: Money, b: Money): Money {
  if (a.currency !== b.currency) {
    throw new TypeError(`Can't add ${a.currency} to ${b.currency}`);
  }

  return money(a.amountMinor + b.amountMinor, a.currency);
}
