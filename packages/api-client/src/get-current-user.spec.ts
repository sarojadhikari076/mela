import { describe, expect, it } from 'vitest';

import { attempt, createApiClient, getCurrentUser, listMembers } from './index.js';

const baseUrl = 'http://api.test';

const user = {
  id: '019a3f0e-0000-7000-8000-000000000000',
  name: 'Alex Organiser',
  email: 'alex@example.com',
  activeOrganizationId: null,
  hasPassword: true,
  twoFactor: { enabled: false, enforced: true },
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

const FIRST_PAGE = { page: 1, pageSize: 25 };

describe('listMembers', () => {
  it('returns null when the role may not see the list', async () => {
    const client = createApiClient({ baseUrl, fetch: respondWith(403, { code: 'FORBIDDEN' }) });

    await expect(listMembers(client, '', user.id, FIRST_PAGE)).resolves.toBeNull();
  });

  it('throws on any other failure', async () => {
    const client = createApiClient({ baseUrl, fetch: respondWith(500, {}) });

    await expect(listMembers(client, '', user.id, FIRST_PAGE)).rejects.toThrow('500');
  });
});

describe('attempt', () => {
  const request = (status: number, body: unknown) => {
    const client = createApiClient({ baseUrl, fetch: respondWith(status, body) });

    return () => client.get({ url: '/anything' });
  };

  it('hands back what the API sent', async () => {
    await expect(attempt(request(200, { id: 1 }))).resolves.toEqual({
      ok: true,
      data: { id: 1 },
    });
  });

  it('carries the API’s own words and code for a refusal', async () => {
    const refusal = { title: 'Too late', detail: 'That ticket has gone.', code: 'SOLD_OUT' };

    await expect(attempt(request(409, refusal))).resolves.toEqual({
      ok: false,
      message: 'That ticket has gone.',
      code: 'SOLD_OUT',
      status: 409,
      meta: null,
      fields: [],
    });
  });

  it('carries the problem’s meta, such as which limit refused it', async () => {
    const meta = { limit: 'eventsLive', used: 3, max: 3 };
    const refusal = { title: 'Over a limit', code: 'LIMIT_REACHED', meta };

    await expect(attempt(request(409, refusal))).resolves.toMatchObject({
      code: 'LIMIT_REACHED',
      meta,
    });
  });

  it('carries the fields a validation failure named, so a form can show each one', async () => {
    const refusal = {
      title: 'Check the form',
      code: 'VALIDATION_FAILED',
      meta: { fields: [{ path: 'email', message: 'Enter a valid email address' }] },
    };

    await expect(attempt(request(422, refusal))).resolves.toMatchObject({
      ok: false,
      status: 422,
      fields: [{ path: 'email', message: 'Enter a valid email address' }],
    });
  });

  it('ignores a `meta.fields` that is not a list of fields, rather than throwing', async () => {
    const refusal = { code: 'VALIDATION_FAILED', meta: { fields: 'nope' } };

    await expect(attempt(request(422, refusal))).resolves.toMatchObject({ fields: [] });
  });

  it('says nothing changed when the server can’t be reached', async () => {
    await expect(
      attempt(() => Promise.reject(new TypeError('down')), 'Try again'),
    ).resolves.toEqual({
      ok: false,
      message: 'Try again',
      code: null,
      status: null,
      meta: null,
      fields: [],
    });
  });
});
