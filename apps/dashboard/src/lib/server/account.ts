import { getApiClient, getMyPreferences, listSignedInDevices } from '@mela/api-client';
import { preferencesSchema, signedInDeviceListSchema } from '@mela/contracts';
import { cache } from 'react';

import { getCookie } from './request-cookie';

/** Where the person is signed in, read once a request (decision 843). */
export const getSignedInDevices = cache(
  async () =>
    signedInDeviceListSchema.parse(await listSignedInDevices(getApiClient(), await getCookie()))
      .items,
);

/** The person's own choices, read once a request (decisions 845 and 846). */
export const getPreferences = cache(async () =>
  preferencesSchema.parse(await getMyPreferences(getApiClient(), await getCookie())),
);
