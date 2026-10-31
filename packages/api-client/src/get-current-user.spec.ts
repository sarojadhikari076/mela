import { describe, expect, it } from 'vitest';

import { createApiClient, getCurrentUser, listMembers } from './index.js';

const baseUrl = 'http://api.test';

const user = {
  id: '019a3f0e-0000-7000-8000-000000000000',
  name: 'Alex Organiser',
  email: 'alex@example.com',
  activeOrganizationId: null,
};

function respondWith(status: number, body: unknown): typeof fetch {
  return () =>
    Promise.resolve(
      new Response(JSON.stringify(body), {
        status,
        headers: { 'content-type': 'application/json' },
      }),
    );
}

describe('getCurrentUser', () => {
  it('returns the signed-in user and forwards the session cookie', async () => {
    let sentCookie: string | null = null;
    const client = createApiClient({
      baseUrl,
      fetch: (input) => {
        sentCookie = (input as Request).headers.get('cookie');

        return respondWith(200, user)(input);
      },
    });

    await expect(getCurrentUser(client, 'session=abc')).resolves.toEqual(user);
    expect(sentCookie).toBe('session=abc');
  });

  it('returns null when there is no valid session', async () => {
    const client = createApiClient({ baseUrl, fetch: respondWith(401, { code: 'UNAUTHORIZED' }) });

    await expect(getCurrentUser(client, '')).resolves.toBeNull();
  });

  it('throws on a server error, rather than treating it as signed out', async () => {
    const client = createApiClient({
      baseUrl,
      fetch: respondWith(500, { code: 'INTERNAL_ERROR' }),
    });

    await expect(getCurrentUser(client, '')).rejects.toThrow('500');
  });

  it('throws when the API is unreachable', async () => {
    const client = createApiClient({ baseUrl, fetch: () => Promise.reject(new TypeError('down')) });

    await expect(getCurrentUser(client, '')).rejects.toThrow();
  });
});

describe('listMembers', () => {
  it('returns null when the role may not see the list', async () => {
    const client = createApiClient({ baseUrl, fetch: respondWith(403, { code: 'FORBIDDEN' }) });

    await expect(listMembers(client, '', user.id)).resolves.toBeNull();
  });

  it('throws on any other failure', async () => {
    const client = createApiClient({ baseUrl, fetch: respondWith(500, {}) });

    await expect(listMembers(client, '', user.id)).rejects.toThrow('500');
  });
});
