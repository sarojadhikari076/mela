import { createClient, createConfig, type Client } from './generated/client/index.js';
import { healthControllerReady } from './generated/sdk.gen.js';
import type { ReadinessDtoOutput } from './generated/types.gen.js';

export * from './generated/index.js';

export type ApiClient = Client;

const REQUEST_TIMEOUT_MS = 3_000;

export function createApiClient({
  baseUrl,
  fetch,
}: {
  baseUrl: string;
  fetch?: typeof globalThis.fetch;
}): ApiClient {
  return createClient(createConfig({ baseUrl, ...(fetch && { fetch }) }));
}

/** Returns null only when the API can't be reached. A 503 still carries a useful report. */
export async function getReadiness(client: ApiClient): Promise<ReadinessDtoOutput | null> {
  try {
    const { data, error } = await healthControllerReady({
      client,
      cache: 'no-store',
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });

    // The client reports a network failure through `error`, instead of throwing.
    if (error instanceof Error) {
      return null;
    }

    return data ?? error;
  } catch {
    return null;
  }
}
