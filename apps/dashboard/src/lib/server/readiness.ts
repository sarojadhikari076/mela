import { getApiClient, getOrganizationReadiness } from '@mela/api-client';
import { organizationReadinessSchema } from '@mela/contracts';
import { cache } from 'react';

import { getCookie } from './request-cookie';

/** The steps to a first sale (decision 765), read once a request for the home and the event. */
export const getReadiness = cache(async (organizationId: string) =>
  organizationReadinessSchema.parse(
    await getOrganizationReadiness(getApiClient(), await getCookie(), organizationId),
  ),
);
