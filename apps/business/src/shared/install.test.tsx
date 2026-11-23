import { describe, expect, it, jest } from '@jest/globals';
import { markLaunched } from '@mela/native/install';
import { deleteEveryAccountDatabase } from '@mela/native/vault';
import { waitFor } from '@testing-library/react-native';

import type * as FakeAuth from '../../test/fake-auth';
import { renderAppHook } from '../../test/render';

import { useClearingTheLastInstall } from './install';
import { PHONE } from './phone';

// The fake is required inside, as Jest runs these before the imports above.
jest.mock('@mela/native/auth', () => ({
  createNativeAuth: () =>
    jest.requireActual<typeof FakeAuth>('../../test/fake-auth').fakeAuthClient,
}));

// A phone whose app was just installed again: no marker among its files (decision 994). The
// clearing itself is the shared hook's, as the app runs it.
jest.mock('@mela/native/install', () => ({
  ...jest.requireActual<object>('@mela/native/install'),
  isFirstLaunch: () => true,
  markLaunched: jest.fn(),
}));

jest.mock('./phone', () => ({
  PHONE: { read: () => null, write: jest.fn(), forget: jest.fn(() => Promise.resolve()) },
}));

describe('the first launch after an install', () => {
  it("clears what the last install left in the Keychain, then remembers it's launched", async () => {
    const { fakeAuthClient } = jest.requireActual<typeof FakeAuth>('../../test/fake-auth');
    const { result } = await renderAppHook(useClearingTheLastInstall);

    await waitFor(() => {
      expect(result.current).toBe(false);
    });
    expect(fakeAuthClient.signOut).toHaveBeenCalled();
    expect(PHONE.forget).toHaveBeenCalledWith('theme');
    expect(PHONE.forget).toHaveBeenCalledWith('app-lock');
    expect(PHONE.forget).toHaveBeenCalledWith('app-lock-offered');
    expect(PHONE.forget).toHaveBeenCalledWith('push-offered');
    expect(deleteEveryAccountDatabase).toHaveBeenCalledWith('business');
    expect(markLaunched).toHaveBeenCalledWith('business');
  });
});
