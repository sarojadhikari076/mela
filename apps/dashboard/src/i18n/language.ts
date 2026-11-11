/**
 * Where the dashboard keeps its language for the pages before signing in, such as the sign-in page
 * itself. Once signed in, the account's choice decides (decision 442), and choosing a language
 * writes this too, so the next sign-in page speaks it.
 */
export const LANGUAGE_COOKIE = 'mela_language';

/** A year, as the theme and sidebar cookies last. */
export const LANGUAGE_COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 365;
