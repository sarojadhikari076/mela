import { createClient, createConfig, type Client } from './generated/client/index.js';
import { retryOnce } from './retry.js';

export type ApiClient = Client;

/** A stopped API refuses at once, so this only cuts off one that is stuck. Doc 14, decision 285. */
export const REQUEST_TIMEOUT_MS = 10_000;

type CreateApiClientArgs = {
  baseUrl: string;
  fetch?: typeof globalThis.fetch;
  /** The browser needs `include` to send the session cookie to the API's origin. */
  credentials?: RequestCredentials;
};

/** Every client retries a failed read once (`retry.ts`); `fetch` is read when a call is made. */
export function createApiClient({ baseUrl, fetch, credentials }: CreateApiClientArgs): ApiClient {
  const send: typeof globalThis.fetch = (input, init) => (fetch ?? globalThis.fetch)(input, init);

  return createClient(
    createConfig({ baseUrl, fetch: retryOnce(send), ...(credentials && { credentials }) }),
  );
}

/**
 * For server code in the Next.js apps. `API_URL` is read on each call, so a build doesn't need to
 * know where the API runs.
 */
export function getApiClient(): ApiClient {
  const baseUrl = process.env.API_URL;

  if (!baseUrl) {
    throw new Error('API_URL is not set');
  }

  return createApiClient({ baseUrl });
}

export type Reply<Data> = { data?: Data; response?: Response };

/** What every signed-in read sends. Never cached, because it's one person's view of the data. */
export const signedIn = (client: ApiClient, cookie: string) => ({
  client,
  cache: 'no-store' as const,
  headers: { cookie },
  signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
});

/** A failure throws, so the page's error boundary shows it. */
export function required<Data>(what: string, { data, response }: Reply<Data>): Data {
  if (data === undefined) {
    throw new Error(`Could not load ${what}: ${response?.status ?? 'no response'}`);
  }

  return data;
}

/** Null when this member's role can't see it, which isn't a failure. */
export const unlessForbidden = <Data>(what: string, reply: Reply<Data>): Data | null =>
  reply.response?.status === 403 ? null : required(what, reply);

export const unlessMissing = <Data>(what: string, reply: Reply<Data>): Data | null =>
  reply.response?.status === 404 ? null : required(what, reply);
