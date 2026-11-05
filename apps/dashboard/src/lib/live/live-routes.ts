import type { LiveSignal, LiveTopic } from '@ticketpulse/contracts';

type Interest = { topics: readonly LiveTopic[]; eventId: string | null };

const NOTHING: Interest = { topics: [], eventId: null };

/** Each list of sales also shows refunds, and the bell can change on any page that reads. */
const SALES: readonly LiveTopic[] = ['orders', 'refunds', 'events'];

/**
 * Pages the dashboard reads again when something they show changes. Pages with a form are left
 * out on purpose: reading again would take the newer version for an `If-Match`, and could save
 * over someone else's change. The ticket board is out too, because a refresh mid-drag moves cards.
 */
const ORGANIZATION_PAGES: Record<string, readonly LiveTopic[]> = {
  '/': ['orders', 'refunds', 'inventory', 'events'],
  '/orders': SALES,
  '/audience': SALES,
  '/finance': SALES,
  '/events': ['orders', 'inventory', 'events'],
  '/audit-log': ['orders', 'refunds', 'events'],
  '/issues': ['issues', 'events'],
};

const EVENT_PAGES: Record<string, readonly LiveTopic[]> = {
  '': ['orders', 'refunds', 'inventory', 'events'],
  '/orders': SALES,
  '/attendees': ['orders', 'checkin', 'events'],
  '/guests': ['orders', 'checkin', 'events'],
  '/door': ['checkin', 'events'],
  '/capacity': ['inventory', 'events'],
  '/issues': ['issues', 'events'],
};

/**
 * Event pages are addressed by the event's web address, not its id (decision 275). This matched a
 * 36-character id until that change, so from then until this fix no event page matched at all and
 * none of them updated live. `new` is the reserved address for creating one, and it is a form, so
 * it stays out by decision 230.
 */
const EVENT_PATH = /^\/events\/(?!new$)([a-z\d][a-z\d-]*)(\/[a-z-]+)?$/;

/**
 * What the open page cares about. `eventIdOf` turns the address in the URL into the id that signals
 * carry; an event outside the newest 100 it knows resolves to null, which widens the interest to
 * every event rather than dropping the page's updates.
 */
export function interestOf(pathname: string, eventIdOf: (slug: string) => string | null): Interest {
  const organizationTopics = ORGANIZATION_PAGES[pathname];

  if (organizationTopics) {
    return { topics: organizationTopics, eventId: null };
  }

  const match = EVENT_PATH.exec(pathname);
  const slug = match?.[1];
  const eventTopics = match ? EVENT_PAGES[match[2] ?? ''] : undefined;

  return slug && eventTopics ? { topics: eventTopics, eventId: eventIdOf(slug) } : NOTHING;
}

export function matters({ topics, eventId }: Interest, signal: LiveSignal): boolean {
  return (
    topics.includes(signal.topic) &&
    (eventId === null || signal.eventId === null || signal.eventId === eventId)
  );
}
