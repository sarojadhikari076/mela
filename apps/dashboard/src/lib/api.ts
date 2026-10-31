import { createApiClient, type ApiClient } from '@ticketpulse/api-client';

/** Read at request time, so a build doesn't need to know where the API runs. */
export function getApiClient(): ApiClient {
  const baseUrl = process.env.API_URL;

  if (!baseUrl) {
    throw new Error('API_URL is not set');
  }

  return createApiClient({ baseUrl });
}
