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
  entityName: process.env.LEGAL_ENTITY_NAME ?? 'TicketPulse',
  entityDetails: process.env.LEGAL_ENTITY_DETAILS ?? '',
  contactEmail: process.env.LEGAL_CONTACT_EMAIL ?? 'support@ticketpulse.co.uk',
  privacyEmail: process.env.LEGAL_PRIVACY_EMAIL ?? 'privacy@ticketpulse.co.uk',
} as const;

/** The date on every legal page. One date, so they can't claim different versions. */
export const LEGAL_UPDATED = '6 November 2026';
