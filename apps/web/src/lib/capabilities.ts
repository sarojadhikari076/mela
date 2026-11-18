import { getApiClient, getPublicCapabilities } from '@mela/api-client';
import {
  LAUNCH_CAPABILITIES,
  publicCapabilitiesSchema,
  type PublicCapabilities,
} from '@mela/contracts';
import { cacheLife, cacheTag } from 'next/cache';

import { claimsOf, type Claims } from './claims';

/**
 * Five minutes behind a deployment's keys. When the API can't be asked it is cards alone, kept for
 * a minute only, so a page can only under-claim and soon asks again. It never throws: the build
 * prerenders the marketing pages with no API, and a throw inside a cache fails the build even when
 * the caller catches it.
 */
async function readCapabilities(): Promise<PublicCapabilities> {
  'use cache';

  cacheTag('capabilities');

  try {
    const capabilities = publicCapabilitiesSchema.parse(
      await getPublicCapabilities(getApiClient()),
    );

    cacheLife({ stale: 60, revalidate: 300, expire: 3_600 });

    return capabilities;
  } catch {
    // Five minutes is the shortest expiry a prerendered page may hold.
    cacheLife({ stale: 30, revalidate: 60, expire: 300 });

    return LAUNCH_CAPABILITIES;
  }
}

/** What this deployment may say is live, read from the API that charges and sends. */
export async function getClaims(): Promise<Claims> {
  return claimsOf(await readCapabilities());
}
