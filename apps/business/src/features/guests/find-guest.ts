import type { GuestView } from '@mela/contracts';
import type { InfiniteData } from '@tanstack/react-query';

type GuestPages = InfiniteData<{ items: GuestView[] }>;

/**
 * A guest the list has read, for its sheet. The API has no guest of its own to ask for (every
 * guest is an order), and a sheet only opens from a row the list showed.
 */
export function findGuest(
  pages: readonly (readonly [unknown, GuestPages | undefined])[],
  guestId: string,
): GuestView | undefined {
  for (const [, data] of pages) {
    const guest = data?.pages.flatMap(({ items }) => items).find(({ id }) => id === guestId);

    if (guest) {
      return guest;
    }
  }

  return undefined;
}
