/**
 * The organiser terms in force, by the date the storefront's legal pages say they were last
 * updated (`apps/web/src/lib/legal.ts`, `LEGAL_UPDATED_ON`). Change both together: an organisation
 * that accepted an older version is asked once to accept the new one (decision 762).
 */
export const ORGANISER_TERMS_VERSION = '2026-11-06';

/** Whether an organisation has accepted the terms now in force. */
export function hasCurrentTerms(termsVersion: string | null): boolean {
  return termsVersion === ORGANISER_TERMS_VERSION;
}
