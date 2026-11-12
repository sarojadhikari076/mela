import { DomainError } from '#core/errors/domain-error.js';

/** Nothing left to settle: a payout or an earlier payment settled it first (decision 470). */
export class NoDoorFeesOwedError extends DomainError {
  readonly code = 'NO_DOOR_FEES_OWED';
  readonly status = 409;
  readonly title = 'This organisation owes no door fees in that currency';
}
