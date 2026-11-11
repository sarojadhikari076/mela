/**
 * Where the dashboard keeps its language for the pages before signing in, such as the sign-in page
 * itself. Once signed in, the account's choice decides (decision 442), and choosing a language
 * writes this too, so the next sign-in page speaks it. Named in contracts, since the API reads it
 * at sign-up.
 */
export { LANGUAGE_COOKIE } from '@mela/contracts';

/** A year, as the theme and sidebar cookies last. */
export const LANGUAGE_COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 365;
