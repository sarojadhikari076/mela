/** Stripe and webhook keys, which Stripe's own errors echo back, masked or not. */
const KEY = /\b(?:sk|rk|pk|whsec)_(?:test|live)_[\w*]+/g;
const BEARER = /\b(Bearer|Basic)\s+[\w.~+/=-]+/gi;
const MAX_LENGTH = 500;

/**
 * A job's failure reason, safe to show staff. Errors can quote credentials or whole requests, so
 * keys are removed and the rest is cut short. Doc 09: secrets never leave the server.
 */
export function redactFailure(reason: string): string {
  const redacted = reason.replace(KEY, '[key removed]').replace(BEARER, '$1 [removed]').trim();

  return redacted.length > MAX_LENGTH ? `${redacted.slice(0, MAX_LENGTH)}…` : redacted;
}
