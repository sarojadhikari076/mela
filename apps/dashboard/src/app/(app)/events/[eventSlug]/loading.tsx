import { EventPageSkeleton } from '../../../../shared/event-skeletons';

/**
 * The boundary for the event's own layout. Without one here, `(detail)/layout.tsx` suspends up to
 * `events/loading.tsx` and an event opens as the events list's card grid.
 */
export default function Loading() {
  return <EventPageSkeleton />;
}
