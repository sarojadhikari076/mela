import { DomainError } from './domain-error.js';

/** Decision 430: an amount in another currency than its event's is refused, never stored. */
export class CurrencyMismatchError extends DomainError {
  readonly code = 'CURRENCY_MISMATCH';
  readonly status = 422;
  readonly title = 'This event sells in another currency';
}

type PricedEvent = { currency: string };

/**
 * Every price, discount, order and refund on an event is in the event's own currency
 * (decision 430). The database's composite keys refuse anything else; this says so first, as a
 * response the organiser can act on rather than a failed write.
 */
export function assertEventCurrency(event: PricedEvent, currencies: readonly string[]): void {
  const other = currencies.find((currency) => currency !== event.currency);

  if (other !== undefined) {
    throw new CurrencyMismatchError(`Its prices are in ${event.currency}, not ${other}.`);
  }
}
