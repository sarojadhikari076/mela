import { DomainError } from '#core/errors/domain-error.js';

/** One answer for a missing hall, shift or price-card item, so another venue's ids tell nothing. */
export class VenueItemNotFoundError extends DomainError {
  readonly code = 'VENUE_ITEM_NOT_FOUND';
  readonly status = 404;
  readonly title = 'That isn’t on this venue’s price card';
}

export class HallPartNotFoundError extends DomainError {
  readonly code = 'HALL_PART_NOT_FOUND';
  readonly status = 422;
  readonly title = 'Choose halls from this venue to combine';
}

export class HallPartIsItselfError extends DomainError {
  readonly code = 'HALL_PART_IS_ITSELF';
  readonly status = 422;
  readonly title = 'A hall can’t be one of its own parts';
}

export class HallPartCombinedError extends DomainError {
  readonly code = 'HALL_PART_COMBINED';
  readonly status = 422;
  readonly title = 'Combine single halls, not a hall that is already combined';
}

export class HallIsAPartError extends DomainError {
  readonly code = 'HALL_IS_A_PART';
  readonly status = 409;
  readonly title = 'A combined hall uses this hall, so it can’t be combined itself';
}

export class HallInCombinationError extends DomainError {
  readonly code = 'HALL_IN_COMBINATION';
  readonly status = 409;
  readonly title = 'A combined hall uses this hall. Remove that one first';
}

export class RentShiftNotFoundError extends DomainError {
  readonly code = 'RENT_SHIFT_NOT_FOUND';
  readonly status = 422;
  readonly title = 'Give rents for this venue’s shifts';
}
