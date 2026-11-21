import { afterEach, describe, expect, it, vi } from 'vitest';

import { ExpoPush } from './expo-push.js';
import { PushNotSentError, type OutgoingPush } from './push-transport.js';

const data = {
  userId: '019a0000-0000-7000-8000-000000000002',
  organizationId: '019a0000-0000-7000-8000-000000000001',
  path: '/functions',
};

const pushTo = (index: number): OutgoingPush => ({
  to: `ExponentPushToken[${String(index)}]`,
  title: 'Today’s functions',
  body: '2 functions at Utsav Party Palace today.',
  data,
});

type Body = { to: string }[];

/** Expo answering each request with an `ok` ticket per message, less the tokens it calls dead. */
function expoThatForgets(dead: Set<string>) {
  return vi.fn((_url: string, init: RequestInit) => {
    const messages = JSON.parse(init.body as string) as Body;

    return Promise.resolve(
      Response.json({
        data: messages.map(({ to }) =>
          dead.has(to)
            ? { status: 'error', message: 'gone', details: { error: 'DeviceNotRegistered' } }
            : { status: 'ok', id: to },
        ),
      }),
    );
  });
}

const expo = (accessToken?: string) =>
  new ExpoPush({ url: 'https://exp.host/--/api/v2/push/send', accessToken });

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('Expo’s push service (decision 1001)', () => {
  it('sends a hundred at a time, and names the tokens that no longer reach a phone', async () => {
    const fetch = expoThatForgets(new Set(['ExponentPushToken[3]', 'ExponentPushToken[150]']));

    vi.stubGlobal('fetch', fetch);

    const outcome = await expo().send(Array.from({ length: 205 }, (_, index) => pushTo(index)));

    expect(
      fetch.mock.calls.map(([, init]) => (JSON.parse(init.body as string) as Body).length),
    ).toEqual([100, 100, 5]);
    expect(outcome.deadTokens).toEqual(['ExponentPushToken[3]', 'ExponentPushToken[150]']);
  });

  it('sends the words, the data, a sound and the app’s channel, with the access token if set', async () => {
    const fetch = expoThatForgets(new Set());

    vi.stubGlobal('fetch', fetch);
    await expo('expo-secret').send([pushTo(1)]);

    const [, init] = fetch.mock.calls[0] ?? [];

    expect(new Headers(init?.headers).get('authorization')).toBe('Bearer expo-secret');
    expect(JSON.parse(init?.body as string)).toEqual([
      {
        to: 'ExponentPushToken[1]',
        title: 'Today’s functions',
        body: '2 functions at Utsav Party Palace today.',
        data,
        sound: 'default',
        priority: 'high',
        channelId: 'default',
      },
    ]);
  });

  it('throws to be retried when Expo refuses the request or can’t be reached', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(new Response('busy', { status: 503 }))),
    );
    await expect(expo().send([pushTo(1)])).rejects.toBeInstanceOf(PushNotSentError);

    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.reject(new TypeError('fetch failed'))),
    );
    await expect(expo().send([pushTo(1)])).rejects.toBeInstanceOf(PushNotSentError);
  });

  it('sends nothing for no pushes', async () => {
    const fetch = expoThatForgets(new Set());

    vi.stubGlobal('fetch', fetch);

    expect(await expo().send([])).toEqual({ deadTokens: [] });
    expect(fetch).not.toHaveBeenCalled();
  });
});
