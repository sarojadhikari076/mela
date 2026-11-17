import { signedIn, unlessForbidden, type ApiClient } from '../client.js';
import { forwardBookControllerRead } from '../generated/sdk.gen.js';
import type { ForwardBookDtoOutput } from '../generated/types.gen.js';

/**
 * A venue's home, the forward book (doc 22, P1h; decision 679). Null for a role that can't read
 * bookings, and for an organisation that offers no venue (decision 670).
 */
export async function getForwardBook(
  client: ApiClient,
  cookie: string,
  orgId: string,
): Promise<ForwardBookDtoOutput | null> {
  return unlessForbidden(
    'the forward book',
    await forwardBookControllerRead({ ...signedIn(client, cookie), path: { orgId } }),
  );
}
