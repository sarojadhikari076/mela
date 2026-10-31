import { getCurrentUser as fetchCurrentUser } from '@ticketpulse/api-client';
import { headers } from 'next/headers';
import { cache } from 'react';

import { getApiClient } from './api';

/** Asks the API, so a revoked session stops working straight away. Cached per request. */
export const getCurrentUser = cache(async () => {
  const requestHeaders = await headers();

  return fetchCurrentUser(getApiClient(), requestHeaders.get('cookie') ?? '');
});
