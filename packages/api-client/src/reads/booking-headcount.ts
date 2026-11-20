import { signedIn, unlessForbidden, type ApiClient } from '../client.js';
import { venueHeadcountControllerOf } from '../generated/sdk.gen.js';
import type { HeadcountDtoOutput } from '../generated/types.gen.js';

/**
 * A booking's expected headcount as the venue reads it (doc 22, P2b; rule 4): the families'
 * answers summed, never a household. Null for a booking that isn't this venue's.
 */
export async function getBookingHeadcount(
  client: ApiClient,
  cookie: string,
  orgId: string,
  bookingId: string,
): Promise<HeadcountDtoOutput | null> {
  const reply = await venueHeadcountControllerOf({
    ...signedIn(client, cookie),
    path: { orgId, bookingId },
  });

  return reply.response?.status === 404 ? null : unlessForbidden('the booking’s headcount', reply);
}
