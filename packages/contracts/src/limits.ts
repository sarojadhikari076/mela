/**
 * Limits that a schema checks and a field shows, kept free of Zod, so a buyer's page that only
 * needs the number doesn't download every schema (doc 14, decision 288).
 */
export const MAX_ANSWER_LENGTH = 500;

/** How long a team invitation can be accepted, which the API enforces and its email says. */
export const INVITATION_VALID_DAYS = 7;

/**
 * The age under which a door may ask for ID at an age-limited event ("Think 25"). It is the
 * reminder email's one claim about the door's policy, so it lives here and not in two languages.
 */
export const CHALLENGE_AGE = 25;
