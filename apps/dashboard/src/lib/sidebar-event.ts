import type { EventView } from '@mela/contracts';

export type SidebarEvent = Pick<
  EventView,
  'id' | 'slug' | 'name' | 'status' | 'startsAt' | 'coverImageUrl'
> & {
  startsLabel: string;
};

const isOpen = ({ status }: SidebarEvent) => status === 'DRAFT' || status === 'PUBLISHED';

/**
 * The event you last had open, or else the next one coming up, or else the latest. Sorted by start
 * date, so the first one still to come is the soonest.
 */
export function chooseSidebarEvent(
  events: SidebarEvent[],
  remembered: string | undefined,
  now: number,
): string | null {
  const open = events.filter(isOpen);
  const next = open.find(({ startsAt }) => new Date(startsAt).getTime() >= now);

  return (
    events.find(({ id }) => id === remembered)?.id ??
    next?.id ??
    open.at(-1)?.id ??
    events.at(-1)?.id ??
    null
  );
}

type ShownSidebarEventArgs = {
  /** The event's web address, when the page is one of its own. */
  slug: string | undefined;
  /** The one chosen in this sidebar since it mounted. */
  chosen: string | null;
  /** The server's choice, from `chooseSidebarEvent`. */
  fallback: string | null;
};

/**
 * The event the sidebar shows: the page's own, else the one chosen here, else the server's
 * choice. The last is what switching organisation needs: the page's data is the new
 * organisation's, but the sidebar stays mounted, so the event it last held is the old one's and
 * isn't in the list. Without it the picker would show nothing chosen.
 */
export function shownSidebarEvent(
  events: readonly SidebarEvent[],
  { slug, chosen, fallback }: ShownSidebarEventArgs,
): SidebarEvent | undefined {
  if (slug !== undefined) {
    return events.find((event) => event.slug === slug);
  }

  return events.find(({ id }) => id === chosen) ?? events.find(({ id }) => id === fallback);
}
