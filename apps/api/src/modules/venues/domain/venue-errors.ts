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

/**
 * A booking from today on stands on what was to change (decision 678): its hall blocks were
 * written from the shift's times and the combined hall's parts, so those stay as they were.
 */
export class BookingsStandOnItError extends DomainError {
  readonly code = 'BOOKINGS_STAND_ON_IT';
  readonly status = 409;
  readonly title = 'Bookings from today on use this, so it can’t change';

  constructor(count: number, item: 'hall' | 'shift') {
    super(
      count === 1
        ? `1 booking from today on uses this ${item}. Move or cancel it first, or add a new ${item}.`
        : `${String(count)} bookings from today on use this ${item}. Move or cancel them first, or add a new ${item}.`,
      { count },
    );
  }
}
