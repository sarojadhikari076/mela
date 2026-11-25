import { DomainError } from '#core/errors/domain-error.js';

/** More functions in planning than a family has: a number running a script (decision 1107). */
export class OccasionLimitError extends DomainError {
  readonly code = 'OCCASION_LIMIT';
  readonly status = 422;
  readonly title = 'A number can plan twenty functions at once. Finish or cancel one first';
}

/** A function's day before today in Nepal: Mela plans what is still to come. */
export class OccasionDatePassedError extends DomainError {
  readonly code = 'OCCASION_DATE_PASSED';
  readonly status = 422;
  readonly title = 'Choose today or a day still to come';
}

/** A change to a function that is cancelled or done, which stays as it ended. */
export class OccasionNotPlanningError extends DomainError {
  readonly code = 'OCCASION_NOT_PLANNING';
  readonly status = 409;
  readonly title = 'This function is cancelled or done, so it can’t change';
}

/** A function at home with nowhere named, after a change that left its place out. */
export class OccasionPlaceRequiredError extends DomainError {
  readonly code = 'OCCASION_PLACE_REQUIRED';
  readonly status = 422;
  readonly title = 'Choose where the home is';
}

export class CeremonyNotFoundError extends DomainError {
  readonly code = 'CEREMONY_NOT_FOUND';
  readonly status = 404;
  readonly title = 'This function has no such ceremony';
}

export class CeremonyLimitError extends DomainError {
  readonly code = 'CEREMONY_LIMIT';
  readonly status = 422;
  readonly title = 'A function can have twelve ceremonies at most';
}

/** A palace booking's function (decision 1112): its day and place are the venue's to change. */
export class OccasionDayIsVenuesError extends DomainError {
  readonly code = 'OCCASION_DAY_IS_VENUES';
  readonly status = 409;
  readonly title = 'The venue sets this function’s day and place. Ask them to change the booking';
}

/**
 * An account with no mobile starting a function (decision 1124): a function's members are keyed
 * by mobile, so the host's must be one the account proved.
 */
export class AccountMobileNeededError extends DomainError {
  readonly code = 'ACCOUNT_MOBILE_NEEDED';
  readonly status = 409;
  readonly title = 'Add your mobile number to your account to plan a function';
}
