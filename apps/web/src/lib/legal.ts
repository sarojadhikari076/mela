/**
 * Who is trading, for the legal pages and the email footer. UK law needs a website and a business
 * email to name the entity behind them, and there isn't one yet (doc 16), so these come from the
 * environment rather than being written into the pages.
 *
 * `LEGAL_ENTITY_DETAILS` is the line that satisfies the Companies Act for a limited company:
 * the registered name, the company number and the registered office. A sole trader gives a
 * trading name and an address instead.
 */
export const LEGAL = {
  entityName: process.env.LEGAL_ENTITY_NAME ?? 'Mela',
  entityDetails: process.env.LEGAL_ENTITY_DETAILS ?? '',
  contactEmail: process.env.LEGAL_CONTACT_EMAIL ?? 'support@melatickets.com',
  privacyEmail: process.env.LEGAL_PRIVACY_EMAIL ?? 'privacy@melatickets.com',
  /**
   * Nepal's E-commerce Act wants a named person who hears complaints (decision 501). Empty until
   * one is appointed, when the pages say only how to complain.
   */
  grievanceOfficerName: process.env.LEGAL_GRIEVANCE_OFFICER_NAME ?? '',
  grievanceOfficerEmail:
    process.env.LEGAL_GRIEVANCE_OFFICER_EMAIL ??
    process.env.LEGAL_CONTACT_EMAIL ??
    'support@melatickets.com',
} as const;

/** The day every legal page was last updated. One date, so they can't claim different versions. */
export const LEGAL_UPDATED_ON = '2026-11-25';

/** As an English page says it: "6 November 2026". */
export const LEGAL_UPDATED = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
}).format(new Date(LEGAL_UPDATED_ON));
