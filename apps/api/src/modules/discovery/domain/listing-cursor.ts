import { isUuid } from '@mela/contracts';

import { InvalidCursorError } from './discovery-errors.js';

/** Where a page of the listing ended: the last card's start and id, which is the sort order. */
export type ListingCursor = { startsAt: Date; id: string };

const SEPARATOR = '~';

/**
 * Keyset paging (decision 525): the next page starts after the last card's (start, id), so a page
 * costs the same however deep it is, and an event added meanwhile can't shift a card onto two
 * pages. Opaque to the client, as base64url, so nobody builds one by hand and then depends on it.
 */
export function encodeCursor({ startsAt, id }: ListingCursor): string {
  return Buffer.from(`${startsAt.toISOString()}${SEPARATOR}${id}`).toString('base64url');
}

export function decodeCursor(cursor: string): ListingCursor {
  const [at, id, ...rest] = Buffer.from(cursor, 'base64url').toString('utf8').split(SEPARATOR);
  const startsAt = new Date(at ?? '');

  if (rest.length > 0 || id === undefined || !isUuid(id) || Number.isNaN(startsAt.getTime())) {
    throw new InvalidCursorError();
  }

  return { startsAt, id };
}
