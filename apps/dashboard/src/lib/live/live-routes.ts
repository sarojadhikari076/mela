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

const EVENT_PATH = /^\/events\/([0-9a-f-]{36})(\/[a-z-]+)?$/;

export function interestOf(pathname: string): Interest {
  const organizationTopics = ORGANIZATION_PAGES[pathname];

  if (organizationTopics) {
    return { topics: organizationTopics, eventId: null };
  }

  const match = EVENT_PATH.exec(pathname);
  const eventTopics = match ? EVENT_PAGES[match[2] ?? ''] : undefined;

  return match?.[1] && eventTopics ? { topics: eventTopics, eventId: match[1] } : NOTHING;
}

export function matters({ topics, eventId }: Interest, signal: LiveSignal): boolean {
  return (
    topics.includes(signal.topic) &&
    (eventId === null || signal.eventId === null || signal.eventId === eventId)
  );
}
