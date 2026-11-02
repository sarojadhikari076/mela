export const SITE_NAME = 'TicketPulse';

export const SITE_DESCRIPTION =
  'Tickets for festivals and independent events, with honest all-in prices.';

/** The storefront's own address, for links that leave the page, such as share cards. */
export function siteUrl(): string {
  return process.env.WEB_URL ?? 'http://localhost:3000';
}
