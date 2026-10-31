import { createApiClient } from '@ticketpulse/api-client';

/** For client components. Server components use `getApiClient` and forward the cookie. */
export const browserApi = createApiClient({
  baseUrl: process.env.NEXT_PUBLIC_API_URL ?? '',
  credentials: 'include',
});
