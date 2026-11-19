import { getApiClient, listSignedInDevices } from '@mela/api-client';
import { signedInDeviceListSchema } from '@mela/contracts';
import { cache } from 'react';

import { getCookie } from './request-cookie';

/** Where the person is signed in, read once a request (decision 843). */
export const getSignedInDevices = cache(
  async () =>
    signedInDeviceListSchema.parse(await listSignedInDevices(getApiClient(), await getCookie()))
      .items,
);
