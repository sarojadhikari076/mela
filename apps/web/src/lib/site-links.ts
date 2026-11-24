/**
 * The organiser pages, in the order the header's menu, the phone menu and the footer list them
 * (decision 581). Keys name their words in `site.nav`.
 */
export const ORGANISER_PAGES = [
  { href: '/organisers', key: 'overview' },
  { href: '/organisers/payments', key: 'payments' },
  { href: '/organisers/box-office', key: 'boxOffice' },
  { href: '/organisers/check-in', key: 'doorApp' },
  { href: '/pricing', key: 'pricing' },
  { href: '/palaces', key: 'palaces' },
  { href: '/vendors', key: 'vendors' },
] as const;

export type OrganiserPageKey = (typeof ORGANISER_PAGES)[number]['key'];

/**
 * Where sign-up and sign-in live, which only the server knows (`dashboardUrl`), and the sales
 * WhatsApp, which `/palaces` offers instead of sign-up: palaces are set up by hand (decision 785).
 */
export type DashboardLinks = { signUp: string; signIn: string; whatsapp: string | null };

/**
 * Venue and vendor pages, where the next step is a conversation rather than a sign-up: palaces are
 * set up by hand, and vendors join a waitlist (decision 1104).
 */
export function isVenuePath(pathname: string): boolean {
  return pathname === '/palaces' || pathname === '/vendors';
}

/**
 * Whether a path, without its language prefix, is one of the organiser pages, where the header
 * offers Sign in and Start selling. A buyer's page doesn't: on an event or at checkout, a button
 * inviting them to sell tickets is a way out of buying one.
 */
export function isOrganiserPath(pathname: string): boolean {
  return ORGANISER_PAGES.some(({ href }) => pathname === href || pathname.startsWith(`${href}/`));
}
