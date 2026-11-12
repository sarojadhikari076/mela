import { DomainError } from '#core/errors/domain-error.js';

export class PlatformTargetNotFoundError extends DomainError {
  readonly code = 'PLATFORM_TARGET_NOT_FOUND';
  readonly status = 404;
  readonly title = 'Nothing on Mela matches that';
}

/** Staff can't lock themselves out, which also means Mela always keeps an admin. */
export class CannotChangeOwnAccessError extends DomainError {
  readonly code = 'CANNOT_CHANGE_OWN_ACCESS';
  readonly status = 409;
  readonly title = 'Ask another admin to change your own access';
}

export class QueueNotFoundError extends DomainError {
  readonly code = 'QUEUE_NOT_FOUND';
  readonly status = 404;
  readonly title = 'No background queue has that name';
}

/** Two fees for one organisation and currency at the same time would leave a checkout guessing. */
export class FeeOverrideOverlapsError extends DomainError {
  readonly code = 'FEE_OVERRIDE_OVERLAPS';
  readonly status = 409;
  readonly title = 'Another fee override for this currency covers some of that time';
}

/** An override reaches new checkouts only, so it can't start before now (decision 495). */
export class FeeOverrideStartsInPastError extends DomainError {
  readonly code = 'FEE_OVERRIDE_IN_PAST';
  readonly status = 422;
  readonly title = 'A fee override starts now or later, and ends after it starts';
}

export class FeeOverrideNotFoundError extends DomainError {
  readonly code = 'FEE_OVERRIDE_NOT_FOUND';
  readonly status = 404;
  readonly title = 'This organisation has no such fee override';
}

/** A city's address is its slug, so two can't share one. */
export class CitySlugTakenError extends DomainError {
  readonly code = 'CITY_SLUG_TAKEN';
  readonly status = 409;
  readonly title = 'Another city already has that address';
}
