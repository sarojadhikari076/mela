import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { accountsWithDatabases, openAccountDatabase } from '@mela/native/vault';
import { act } from '@testing-library/react-native';
import { Alert, type AlertButton } from 'react-native';

import type * as FakeAuth from '../../test/fake-auth';
import { renderAppHook } from '../../test/render';

import { useAskBeforeLosingScans } from './door-sign-out';

jest.mock(
  '@mela/native/auth',
  () => jest.requireActual<typeof FakeAuth>('../../test/fake-auth').fakeAuthModule,
);

// The phone's own store, which the door's device id is kept in: nothing kept yet.
jest.mock('./phone', () => ({ PHONE: { read: () => null, write: jest.fn() } }));

/** Each account's door rows, as its database holds them: how many scans each event has queued. */
function phoneWith(queues: Record<string, number[]>) {
  jest.mocked(accountsWithDatabases).mockReturnValue(Object.keys(queues));
  jest.mocked(openAccountDatabase).mockImplementation(
    (_app, userId) =>
      ({
        getAllAsync: () =>
          Promise.resolve(
            (queues[userId] ?? []).map((count) => ({
              state: JSON.stringify({ queue: Array.from({ length: count }) }),
            })),
          ),
      }) as unknown as ReturnType<typeof openAccountDatabase>,
  );
}

/** Answers the alert with the button whose words are given. */
function answerWith(words: string) {
  return jest.spyOn(Alert, 'alert').mockImplementation((_title, _body, buttons?: AlertButton[]) => {
    buttons?.find(({ text }) => text === words)?.onPress?.();
  });
}

beforeEach(() => {
  jest.restoreAllMocks();
});

describe('signing out with scans the door hasn’t sent (decision 1005)', () => {
  it('goes ahead at once when every scan has reached Mela', async () => {
    phoneWith({ ada: [0, 0] });
    const alert = jest.spyOn(Alert, 'alert');
    const { result } = await renderAppHook(useAskBeforeLosingScans);

    await expect(result.current()).resolves.toBe(true);
    expect(alert).not.toHaveBeenCalled();
  });

  it('counts every account’s unsent scans, and keeps them if asked to', async () => {
    phoneWith({ ada: [2], mani: [1, 0] });
    const alert = answerWith('Stay signed in');
    const { result } = await renderAppHook(useAskBeforeLosingScans);
    let isSure: boolean | undefined;

    await act(async () => {
      isSure = await result.current();
    });

    expect(isSure).toBe(false);
    expect(alert).toHaveBeenCalledWith(
      'Scans not sent',
      '3 scans this phone let in haven’t reached Mela yet. Signing out deletes them.',
      expect.any(Array),
      expect.any(Object),
    );
  });

  it('signs one account out when its own scans are all sent, and the door says so first otherwise', async () => {
    phoneWith({ ada: [1], mani: [0] });
    const alert = answerWith('Sign out anyway');
    const { result } = await renderAppHook(useAskBeforeLosingScans);

    await expect(result.current(['mani'])).resolves.toBe(true);
    await expect(result.current(['ada'])).resolves.toBe(true);
    expect(alert).toHaveBeenCalledTimes(1);
  });
});
