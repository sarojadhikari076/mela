import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import {
  accountsWithDatabases,
  deleteAccountDatabase,
  deleteEveryAccountDatabase,
} from '@mela/native/vault';
import type { DehydratedState } from '@tanstack/react-query';
import { act, waitFor } from '@testing-library/react-native';

import { fakePhone, person, setUpPhone } from '../../test/fake-auth';
import type * as FakeAuth from '../../test/fake-auth';
import { renderAppHook, testQueryClient } from '../../test/render';

import {
  deviceAccountsQuery,
  useDeleteAccount,
  useLetGoOfRefusedSession,
  useSignOutOfAccount,
} from './accounts';
import { keepsAnswer, ME_QUERY, ownerOfAnswers } from './session';

// The fake is required inside, as Jest runs these before the imports above.
jest.mock('@mela/native/auth', () => ({
  createNativeAuth: () =>
    jest.requireActual<typeof FakeAuth>('../../test/fake-auth').fakeAuthClient,
}));

const mockRemove = jest.fn<() => Promise<unknown>>();

jest.mock('@mela/api-client', () => ({
  ...jest.requireActual<object>('@mela/api-client'),
  meControllerMe: () => jest.requireActual<typeof FakeAuth>('../../test/fake-auth').me(),
  meControllerRemove: () => mockRemove(),
}));

const ADA = person('Ada Admin', 1);
const MANI = person('Mani Manager', 2);

beforeEach(() => {
  setUpPhone(ADA, MANI);
  jest.mocked(deleteAccountDatabase).mockClear();
  jest.mocked(deleteEveryAccountDatabase).mockClear();
  jest.mocked(accountsWithDatabases).mockReturnValue([]);
});

describe("what's kept of an account on the phone (decision 994)", () => {
  it("keeps an account's answers, and not the phone's, which hold session tokens", () => {
    expect(keepsAnswer(ME_QUERY)).toBe(true);
    expect(keepsAnswer(deviceAccountsQuery.queryKey)).toBe(false);
  });

  it('says whose answers a cache holds by who the API said was signed in, or nobody', () => {
    const holding = (data: unknown) =>
      ({
        queries: [{ queryKey: ME_QUERY, state: { data } }],
        mutations: [],
      }) as unknown as DehydratedState;

    expect(ownerOfAnswers(holding(ADA))).toBe(ADA.id);
    expect(ownerOfAnswers(holding(undefined))).toBeNull();
  });

  it('deletes the database of an account no longer signed in on the phone, as it lists them', async () => {
    jest.mocked(accountsWithDatabases).mockReturnValue([ADA.id, 'signed-out-elsewhere']);

    await testQueryClient().query(deviceAccountsQuery);

    expect(deleteAccountDatabase).toHaveBeenCalledWith('business', 'signed-out-elsewhere');
    expect(deleteAccountDatabase).not.toHaveBeenCalledWith('business', ADA.id);
  });

  it("deletes an account's database when it signs out of the phone", async () => {
    const { result } = await renderAppHook(useSignOutOfAccount);

    await act(() => result.current.mutateAsync());

    expect(deleteAccountDatabase).toHaveBeenCalledWith('business', ADA.id);
  });
});

describe('a session the API refuses', () => {
  it('lets the account go, and the next on the phone is in use', async () => {
    // Signed out from the dashboard's devices: the phone still holds it, the API won't take it.
    fakePhone.refused.add(ADA.id);

    await renderAppHook(useLetGoOfRefusedSession);

    await waitFor(() => {
      expect(fakePhone.inUse).toBe(MANI);
    });
    expect(deleteAccountDatabase).toHaveBeenCalledWith('business', ADA.id);
  });

  it('signs the phone out when it was the only account on it', async () => {
    setUpPhone(ADA);
    fakePhone.refused.add(ADA.id);

    await renderAppHook(useLetGoOfRefusedSession);

    await waitFor(() => {
      expect(deleteEveryAccountDatabase).toHaveBeenCalledWith('business');
    });
    expect(fakePhone.inUse).toBeNull();
  });
});

describe('a session the session store drops', () => {
  it('lets the account go when the API no longer has it, and the next on the phone is in use', async () => {
    const { rerender } = await renderAppHook(useLetGoOfRefusedSession);

    // Better Auth reads the session again, as the app comes back, and the API has ended it.
    fakePhone.inUse = null;
    fakePhone.signedIn = [MANI];
    await rerender({});

    await waitFor(() => {
      expect(fakePhone.inUse).toBe(MANI);
    });
    expect(deleteAccountDatabase).toHaveBeenCalledWith('business', ADA.id);
  });

  it('takes up an account still on the phone when the app opens with nobody in use', async () => {
    // The API ended the one in use while the app was closed; Mani is still signed in on the phone.
    setUpPhone(null, MANI);

    await renderAppHook(useLetGoOfRefusedSession);

    await waitFor(() => {
      expect(fakePhone.inUse).toBe(MANI);
    });
  });

  it('keeps an account put aside while two-step asks another for its code', async () => {
    const { rerender } = await renderAppHook(useLetGoOfRefusedSession);

    fakePhone.inUse = null;
    await rerender({});
    await act(() => Promise.resolve());

    expect(fakePhone.inUse).toBeNull();
    expect(deleteAccountDatabase).not.toHaveBeenCalled();
  });
});

describe('deleting the account', () => {
  it('names the organisations to hand over first when the API refuses', async () => {
    mockRemove.mockResolvedValue({
      error: {
        meta: {
          organizations: [{ id: '019a0000-0000-7000-8000-000000000099', name: 'Dhun Live' }],
        },
      },
      response: { ok: false, status: 409 },
    });
    const { result } = await renderAppHook(useDeleteAccount);

    await expect(result.current(ADA.email)).resolves.toEqual({
      outcome: 'blocked',
      blockedBy: ['Dhun Live'],
    });
    expect(deleteAccountDatabase).not.toHaveBeenCalled();
  });

  it('lets the account go once it is deleted, and the next one is in use', async () => {
    mockRemove.mockResolvedValue({ data: undefined, response: { ok: true, status: 204 } });
    const { result } = await renderAppHook(useDeleteAccount);

    await act(async () => {
      await expect(result.current(ADA.email)).resolves.toEqual({ outcome: 'deleted' });
    });

    expect(deleteAccountDatabase).toHaveBeenCalledWith('business', ADA.id);
    expect(fakePhone.inUse).toBe(MANI);
  });

  it('signs the phone out when the deleted account was the only one on it', async () => {
    setUpPhone(ADA);
    mockRemove.mockResolvedValue({ data: undefined, response: { ok: true, status: 204 } });
    const { result } = await renderAppHook(useDeleteAccount);

    await act(async () => {
      await result.current(ADA.email);
    });

    expect(deleteEveryAccountDatabase).toHaveBeenCalledWith('business');
  });
});
