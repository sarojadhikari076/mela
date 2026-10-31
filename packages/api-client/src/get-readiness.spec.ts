import { describe, expect, it } from 'vitest';

import { createApiClient, getReadiness } from './index.js';

const baseUrl = 'http://api.test';

const readiness = {
  status: 'ready',
  version: 'test',
  checkedAt: '2026-10-31T12:00:00.000Z',
  checks: { database: 'up', redis: 'up' },
  worker: { status: 'running', lastHeartbeatAt: '2026-10-31T11:59:50.000Z' },
};

function jsonResponse(status: number, body: unknown): typeof fetch {
  return () =>
    Promise.resolve(
      new Response(JSON.stringify(body), {
        status,
        headers: { 'content-type': 'application/json' },
      }),
    );
}

describe('getReadiness', () => {
  it('returns the readiness report', async () => {
    const client = createApiClient({ baseUrl, fetch: jsonResponse(200, readiness) });

    await expect(getReadiness(client)).resolves.toEqual(readiness);
  });

  it('keeps the report on a 503, which says what is down', async () => {
    const unavailable = {
      ...readiness,
      status: 'unavailable',
      checks: { database: 'down', redis: 'up' },
    };
    const client = createApiClient({ baseUrl, fetch: jsonResponse(503, unavailable) });

    await expect(getReadiness(client)).resolves.toEqual(unavailable);
  });

  it('returns null when the API cannot be reached', async () => {
    const client = createApiClient({
      baseUrl,
      fetch: () => Promise.reject(new TypeError('fetch failed')),
    });

    await expect(getReadiness(client)).resolves.toBeNull();
  });
});
