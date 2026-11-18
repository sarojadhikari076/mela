import type { EventView } from '@mela/contracts';

/** An event to switch to, from the event header or the command palette. */
export type EventChoice = Pick<
  EventView,
  'id' | 'slug' | 'name' | 'status' | 'startsAt' | 'coverImageUrl'
> & {
  startsLabel: string;
};
