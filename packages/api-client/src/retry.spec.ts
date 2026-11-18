import { describe, expect, it, vi } from 'vitest';

import { createApiClient, getCurrentUser, retryOnce, RETRY_DELAY_MS } from './index.js';

const user = {
  id: '019a3f0e-0000-7000-8000-000000000000',
  name: 'Alex Organiser',
  email: 'alex@example.com',
  activeOrganizationId: null,
  hasPassword: true,
  twoFactor: { enabled: false, enforced: true },
};

const ok = () =>
  new Response(JSON.stringify(user), {
    status: 200,
    headers: { 'content-type': 'application/json' },
  });

const status = (code: number) => new Response('{}', { status: code });

/** A fetch that answers each call with the next of these, a Response or an error to throw. */
function scripted(...answers: (Response | Error)[]) {
  const calls: Request[] = [];
  const fetch = vi.fn((input: RequestInfo | URL) => {
    calls.push(input as Request);
    const answer = answers.shift();

    return answer instanceof Error ? Promise.reject(answer) : Promise.resolve(answer ?? ok());
  });

  return { fetch: fetch as unknown as typeof globalThis.fetch, calls };
}

describe('retryOnce (UX-13)', () => {
  it('reads again once, after a short pause, when the network fails', async () => {
    vi.useFakeTimers();
    const { fetch, calls } = scripted(new TypeError('fetch failed'), ok());
    const client = createApiClient({ baseUrl: 'http://api.test', fetch });
    const reading = getCurrentUser(client, 'session=abc');

    await vi.advanceTimersByTimeAsync(RETRY_DELAY_MS);

    await expect(reading).resolves.toEqual(user);
    expect(calls).toHaveLength(2);
    expect(calls[1]?.headers.get('cookie')).toBe('session=abc');
    vi.useRealTimers();
  });

  it.each([502, 503])('reads again once on a %d from a proxy', async (code) => {
    const { fetch, calls } = scripted(status(code), ok());

    await expect(
      getCurrentUser(createApiClient({ baseUrl: 'http://api.test', fetch }), ''),
    ).resolves.toEqual(user);
    expect(calls).toHaveLength(2);
  });

  it('gives up after the second try, so a down API still shows as down', async () => {
    const { fetch, calls } = scripted(status(503), status(503));

    await expect(
      getCurrentUser(createApiClient({ baseUrl: 'http://api.test', fetch }), ''),
    ).rejects.toThrow();
    expect(calls).toHaveLength(2);
  });

  it('never repeats a write, which might already have happened', async () => {
    const { fetch, calls } = scripted(status(503));
    const retrying = retryOnce(fetch);

    await retrying(new Request('http://api.test/v1/orders', { method: 'POST', body: '{}' }));
    expect(calls).toHaveLength(1);
  });

  it('answers a 500 or a 401 at once: they are the API speaking, not the network', async () => {
    for (const code of [500, 401]) {
      const { fetch, calls } = scripted(status(code));

      expect((await retryOnce(fetch)(new Request('http://api.test/v1/me'))).status).toBe(code);
      expect(calls).toHaveLength(1);
    }
  });

  it('does not retry a read that was cancelled or timed out', async () => {
    const { fetch, calls } = scripted(new DOMException('timed out', 'TimeoutError'));

    await expect(retryOnce(fetch)(new Request('http://api.test/v1/me'))).rejects.toThrow(
      'timed out',
    );
    expect(calls).toHaveLength(1);
  });
});
