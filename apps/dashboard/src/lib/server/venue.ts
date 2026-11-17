import { getApiClient, getVenueSetup as fetchVenueSetup } from '@mela/api-client';
import { venueSetupSchema } from '@mela/contracts';

import { getCookie } from './request-cookie';

/** Null for a role that may not read the halls, or an organisation with no venue (decision 670). */
export async function getVenueSetup(organizationId: string) {
  const setup = await fetchVenueSetup(getApiClient(), await getCookie(), organizationId);

  return setup && venueSetupSchema.parse(setup);
}
