import {
  getApiClient,
  getMyPreferences,
  listMyOrganizations,
  listSignedInDevices,
} from '@mela/api-client';
import {
  myOrganizationListSchema,
  preferencesSchema,
  signedInDeviceListSchema,
} from '@mela/contracts';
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

/** The organisations the person is in, and which they alone own, read once a request (848). */
export const getMyOrganizations = cache(
  async () =>
    myOrganizationListSchema.parse(await listMyOrganizations(getApiClient(), await getCookie()))
      .items,
);
