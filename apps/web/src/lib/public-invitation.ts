import { getApiClient, getPublicInvitation } from '@mela/api-client';
import { publicInvitationSchema, type PublicInvitation } from '@mela/contracts';
import { cacheLife, cacheTag } from 'next/cache';

/**
 * A function's public invitation (ADR 0015), cached as the storefront's other public pages are
 * (decision 118): a minute at most, so a family's change shows soon while a link shared to a busy
 * group doesn't call the API on every open. A code that isn't one is kept for less.
 */
export async function readPublicInvitation(code: string): Promise<PublicInvitation | null> {
  'use cache';

  cacheTag(`invite:${code}`);

  const found = await getPublicInvitation(getApiClient(), code);

  cacheLife(
    found ? { stale: 30, revalidate: 60, expire: 300 } : { stale: 5, revalidate: 10, expire: 30 },
  );

  return found && publicInvitationSchema.parse(found);
}
