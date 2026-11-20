import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { act, screen, waitFor } from '@testing-library/react-native';

import { fakeAuthClient, fakePhone, person, setUpPhone, tokenOf } from '../../test/fake-auth';
import type * as FakeAuth from '../../test/fake-auth';
import { renderAppHook, testQueryClient } from '../../test/render';

import { deviceAccountsQuery, useSignOutOfAccount, useSwitchAccount } from './accounts';
import { ME_QUERY } from './session';

// The fake is required inside, as Jest runs these before the imports above.
jest.mock('@mela/native/auth', () => ({
  createNativeAuth: () =>
    jest.requireActual<typeof FakeAuth>('../../test/fake-auth').fakeAuthClient,
}));

jest.mock('@mela/api-client', () => ({
  ...jest.requireActual<object>('@mela/api-client'),
  meControllerMe: () => jest.requireActual<typeof FakeAuth>('../../test/fake-auth').me(),
}));

const ADA = person('Ada Admin', 1);
const MANI = person('Mani Manager', 2, 'ne');
const ORDERS = ['orders'] as const;

/** A cache holding the account's answers, as a phone in use has, and the phone's list. */
function cacheOfAda() {
  const queryClient = testQueryClient();

  queryClient.setQueryData(ME_QUERY, ADA);
  queryClient.setQueryData(ORDERS, ['an order of Ada’s']);
  queryClient.setQueryData(deviceAccountsQuery.queryKey, []);

  return queryClient;
}

beforeEach(() => {
  setUpPhone(ADA, MANI);
});

describe('switching account', () => {
  it("opens the other account and empties the last one's answers, keeping the phone's list", async () => {
    const queryClient = cacheOfAda();
    const { result } = await renderAppHook(useSwitchAccount, queryClient);

    await act(() => result.current.mutateAsync(tokenOf(MANI)));

    expect(fakePhone.inUse).toBe(MANI);
    expect(queryClient.getQueryData(ORDERS)).toBeUndefined();
    expect(queryClient.getQueryData(deviceAccountsQuery.queryKey)).toEqual([]);
  });

  it("says so and keeps the account in use when the API can't open the other", async () => {
    const queryClient = cacheOfAda();
    const { result } = await renderAppHook(useSwitchAccount, queryClient);

    await act(async () => {
      await result.current.mutateAsync('a-session-no-longer-here').catch(() => undefined);
    });

    expect(fakePhone.inUse).toBe(ADA);
    expect(queryClient.getQueryData(ORDERS)).toEqual(['an order of Ada’s']);
    expect(
      await screen.findByText("That account couldn't be opened. Sign in to it again."),
    ).toBeTruthy();
  });
});

describe('signing out of one account', () => {
  it('ends only the account in use, and the next one is in use with nothing of the last', async () => {
    const queryClient = cacheOfAda();
    const { result } = await renderAppHook(useSignOutOfAccount, queryClient);

    await act(() => result.current.mutateAsync());

    expect(fakeAuthClient.multiSession.revoke).toHaveBeenCalledWith({
      sessionToken: tokenOf(ADA),
    });
    expect(fakePhone.inUse).toBe(MANI);
    expect(queryClient.getQueryData(ORDERS)).toBeUndefined();
    await waitFor(() => {
      expect(queryClient.getQueryData(ME_QUERY)).toEqual(MANI);
    });
  });
});
