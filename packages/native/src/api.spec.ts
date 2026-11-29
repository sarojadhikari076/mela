import { appVersionsControllerDescribe } from '@mela/api-client';
import { describe, expect, it, vi } from 'vitest';

import { createNativeApi } from './api';

const CLIENT = { app: 'business', version: '0.1.0', platform: 'ios' } as const;

function recording(cookie: string) {
  const sent: Request[] = [];
  const api = createNativeApi({
    baseUrl: 'https://api.example',
    client: CLIENT,
    cookie: () => Promise.resolve(cookie),
    fetch: (input) => {
      sent.push(input as Request);

      return Promise.resolve(Response.json({ minimum: { business: '0.0.0', mobile: '0.0.0' } }));
    },
  });

  return { api, sent };
}

describe('the API as an app calls it', () => {
  it('names the app on every request and sends the session from the secure store', async () => {
    const { api, sent } = recording('better-auth.session_token=abc');

    await appVersionsControllerDescribe({ client: api });

    expect(sent[0]?.headers.get('x-mela-app')).toBe('business/0.1.0 (ios)');
    expect(sent[0]?.headers.get('cookie')).toBe('better-auth.session_token=abc');
    expect(sent[0]?.credentials).toBe('omit');
  });

  it('sends no cookie header when signed out', async () => {
    const { api, sent } = recording('');

    await appVersionsControllerDescribe({ client: api });

    expect(sent[0]?.headers.has('cookie')).toBe(false);
    expect(sent[0]?.headers.get('x-mela-app')).toBe('business/0.1.0 (ios)');
  });

  it('says what two-step a 403 asks for, and nothing for any other refusal', async () => {
    const onTwoStep = vi.fn();
    const answer = (status: number, code: string) => () =>
      Promise.resolve(Response.json({ code }, { status }));
    const callWith = (fetch: () => Promise<Response>) =>
      appVersionsControllerDescribe({
        client: createNativeApi({
          baseUrl: 'https://api.example',
          client: CLIENT,
          cookie: () => Promise.resolve('a=b'),
          onTwoStep,
          fetch,
        }),
      });

    await callWith(answer(403, 'TWO_FACTOR_REQUIRED'));
    await callWith(answer(403, 'TWO_STEP_NEEDED'));
    await callWith(answer(403, 'FORBIDDEN'));
    await callWith(answer(400, 'TWO_STEP_NEEDED'));

    expect(onTwoStep.mock.calls).toEqual([['setup'], ['verify']]);
  });
});
