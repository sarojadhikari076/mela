/** Where and when an event is, as it stood before an edit. */
export type EventPlace = {
  status: string;
  venueName: string;
  venueAddress: string;
  city: string;
  occurrences: readonly { startsAt: Date; endsAt: Date }[];
};

/** The same, as an edit asks for it. */
export type EventPlaceInput = Pick<EventPlace, 'venueName' | 'venueAddress' | 'city'> & {
  startsAt: string;
  endsAt: string;
};

/**
 * Whether an edit moves an event its buyers already hold tickets for (decision 1050): it is on
 * sale, and its start, its end or where it is changes. Mela pushes them to open their order; its
 * name, its description or its artwork changing tells them nothing they must act on.
 */
export function movesItsBuyers(before: EventPlace, input: EventPlaceInput): boolean {
  const [was] = before.occurrences;

  if (before.status !== 'PUBLISHED' || !was) {
    return false;
  }

  return (
    was.startsAt.getTime() !== Date.parse(input.startsAt) ||
    was.endsAt.getTime() !== Date.parse(input.endsAt) ||
    before.venueName.trim() !== input.venueName.trim() ||
    before.venueAddress.trim() !== input.venueAddress.trim() ||
    before.city.trim() !== input.city.trim()
  );
}
