import type { EventView } from '@ticketpulse/contracts';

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
