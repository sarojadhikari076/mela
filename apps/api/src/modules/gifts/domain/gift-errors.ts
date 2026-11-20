import { DomainError } from '#core/errors/domain-error.js';

/** A reader the host hasn't given this part of the gifts to (decision 951). */
export class GiftsNotAllowedError extends DomainError {
  readonly code = 'GIFTS_NOT_ALLOWED';
  readonly status = 403;
  readonly title = 'The host hasn’t given this number that part of the gifts';
}

/** A hold isn't agreed yet, and a cancelled function has no gift table. */
export class GiftTableClosedError extends DomainError {
  readonly code = 'GIFT_TABLE_CLOSED';
  readonly status = 409;
  readonly title = 'Gifts can be written only for a confirmed or completed function';
}

export class GiftLimitError extends DomainError {
  readonly code = 'GIFT_LIMIT';
  readonly status = 422;
  readonly title = 'This function’s ledger is full';
}

export class GivenGiftLimitError extends DomainError {
  readonly code = 'GIVEN_GIFT_LIMIT';
  readonly status = 422;
  readonly title = 'The family’s book of what it gave is full';
}

/** A given gift that isn't this host's, or was removed already. */
export class GivenGiftNotFoundError extends DomainError {
  readonly code = 'GIVEN_GIFT_NOT_FOUND';
  readonly status = 404;
  readonly title = 'There’s no such gift in the family’s book';
}
