import { createApiClient } from '@ticketpulse/api-client';

/** The session cookie is the API's, so it has to travel with every call. */
export const browserApi = createApiClient({
  baseUrl: process.env.NEXT_PUBLIC_API_URL ?? '',
  credentials: 'include',
});

/** Longer than this at a gate, and judging it here is better than waiting. */
export const ONLINE_TIMEOUT_MS = 2500;
