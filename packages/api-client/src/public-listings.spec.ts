import { describe, expect, it } from 'vitest';

import { createApiClient, getPublicCapabilities, listCities, listPublicEvents } from './index.js';

const baseUrl = 'http://api.test';

const answering =
  (status: number, body: unknown): typeof fetch =>
  () =>
    Promise.resolve(
      new Response(JSON.stringify(body), {
        status,
        headers: { 'content-type': 'application/json' },
      }),
    );

const unreachable: typeof fetch = () => Promise.reject(new TypeError('fetch failed'));

/**
 * PERF-1: the storefront caches what these return, so a failure must throw rather than come back
 * as an empty list that a cache would then serve to everyone for minutes.
 */
describe('the storefront’s cached reads', () => {
  it('give back what the API answers', async () => {
    const client = createApiClient({
      baseUrl,
      fetch: answering(200, { items: [], nextCursor: null }),
    });

    await expect(listPublicEvents(client)).resolves.toEqual({ items: [], nextCursor: null });
  });

  it.each([
    ['a 503', answering(503, { title: 'Unavailable' })],
    ['no answer at all', unreachable],
  ])('throw on %s', async (_, fetch) => {
    const client = createApiClient({ baseUrl, fetch });

    await expect(listPublicEvents(client)).rejects.toThrow();
    await expect(listCities(client)).rejects.toThrow();
    await expect(getPublicCapabilities(client)).rejects.toThrow();
  });
});
