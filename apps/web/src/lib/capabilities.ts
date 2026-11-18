import { getApiClient, getPublicCapabilities } from '@mela/api-client';
import {
  LAUNCH_CAPABILITIES,
  publicCapabilitiesSchema,
  type PublicCapabilities,
} from '@mela/contracts';
import { cacheLife, cacheTag } from 'next/cache';

import { claimsOf, type Claims } from './claims';

/** Five minutes behind a deployment's keys. A failed read throws, so it is never cached. */
async function readCapabilities(): Promise<PublicCapabilities> {
  'use cache';

  cacheTag('capabilities');
  cacheLife({ stale: 60, revalidate: 300, expire: 3_600 });

  return publicCapabilitiesSchema.parse(await getPublicCapabilities(getApiClient()));
}

/** The API's answer, or cards alone when it can't be asked, so a page can only under-claim. */
export async function getClaims(): Promise<Claims> {
  try {
    return claimsOf(await readCapabilities());
  } catch {
    return claimsOf(LAUNCH_CAPABILITIES);
  }
}
