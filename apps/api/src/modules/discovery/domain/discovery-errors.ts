import { DomainError } from '#core/errors/domain-error.js';

/**
 * One answer for "there is no such page" and "there is, but nothing listed points at it", so a
 * private event's artist or venue can't be discovered by guessing its slug (decision 526).
 */
export class CityNotFoundError extends DomainError {
  readonly code = 'CITY_NOT_FOUND';
  readonly status = 404;
  readonly title = 'City not found';
}

export class ArtistNotFoundError extends DomainError {
  readonly code = 'ARTIST_NOT_FOUND';
  readonly status = 404;
  readonly title = 'Artist not found';
}

export class VenueNotFoundError extends DomainError {
  readonly code = 'VENUE_NOT_FOUND';
  readonly status = 404;
  readonly title = 'Venue not found';
}

export class OrganizerNotFoundError extends DomainError {
  readonly code = 'ORGANIZER_NOT_FOUND';
  readonly status = 404;
  readonly title = 'Organiser not found';
}

/** A cursor is ours to write; one that doesn't read back was edited or is from another listing. */
export class InvalidCursorError extends DomainError {
  readonly code = 'INVALID_CURSOR';
  readonly status = 422;
  readonly title = 'This page of results no longer exists';
}

/** An event can only be placed in a city, at a venue, with an artist that exists. */
export class UnknownPlaceError extends DomainError {
  readonly code = 'UNKNOWN_PLACE';
  readonly status = 422;
  readonly title = 'That city, venue or artist no longer exists';
}

/**
 * More searches than the platform answers in a second (decision 1062). Search sheds load rather
 * than slowing every page: lists, cached searches and event pages carry on as before.
 */
export class SearchBusyError extends DomainError {
  readonly code = 'SEARCH_BUSY';
  readonly status = 429;
  readonly title = 'Search is busy. Try again in a moment';
}
