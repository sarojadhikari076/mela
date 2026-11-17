import { signedIn, unlessForbidden, type ApiClient } from '../client.js';
import { venueControllerSetup } from '../generated/sdk.gen.js';
import type { VenueSetupDtoOutput } from '../generated/types.gen.js';

/**
 * A venue's halls, shifts, price card and terms, in one read (doc 22, P1b). Null for a role that
 * can't read them, and for an organisation that offers no venue (decision 670).
 */
export async function getVenueSetup(
  client: ApiClient,
  cookie: string,
  orgId: string,
): Promise<VenueSetupDtoOutput | null> {
  return unlessForbidden(
    'the venue',
    await venueControllerSetup({ ...signedIn(client, cookie), path: { orgId } }),
  );
}
