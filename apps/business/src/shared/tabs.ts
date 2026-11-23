import {
  includesLine,
  isStartPageOffered,
  roleCan,
  type Membership,
  type StartPage,
} from '@mela/contracts';
import type { Href } from 'expo-router';

/**
 * Which of the app's tabs the organisation in use shows (decisions 995, 1014). A venue has the
 * palace's day; a ticketing organisation its orders, events and issues as far as the role reads
 * them; money for a venue's takings or the roles that see payouts.
 */
export function tabsFor(organisation: Pick<Membership, 'offers' | 'role'> | null) {
  if (organisation === null) {
    return { isVenue: false, sellsTickets: false, worksIssues: false, seesMoney: false };
  }

  const isVenue = includesLine(organisation.offers, 'venue');
  const can = (subject: 'Order' | 'Issue' | 'PayoutAccount') =>
    includesLine(organisation.offers, 'tickets') && roleCan(organisation.role, 'read', subject);

  return {
    isVenue,
    // A venue that sells tickets too keeps the palace's day: its events are on the dashboard.
    sellsTickets: can('Order') && !isVenue,
    worksIssues: can('Issue') && !isVenue,
    seesMoney: isVenue || can('PayoutAccount'),
  };
}

/** The tab each start page is, past Home, which is the first tab already. */
const START_TABS = {
  EVENTS: '/events',
  CALENDAR: '/calendar',
  BOOKINGS: '/bookings',
} as const satisfies Record<Exclude<StartPage, 'HOME'>, Href>;

/**
 * The tab signing in opens on (decision 1028): the start page the person chose, where the
 * organisation in use has it and the app shows it as a tab; null for the first tab, Home.
 */
export function startTabFor(
  page: StartPage,
  organisation: Pick<Membership, 'offers' | 'role'> | null,
): Href | null {
  if (page === 'HOME' || organisation === null || !isStartPageOffered(page, organisation.offers)) {
    return null;
  }

  const { isVenue, sellsTickets } = tabsFor(organisation);
  const isShown = page === 'EVENTS' ? sellsTickets : isVenue;

  return isShown ? START_TABS[page] : null;
}
