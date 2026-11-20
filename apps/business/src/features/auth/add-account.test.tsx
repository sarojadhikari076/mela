import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import type { AuthMessages } from '@mela/contracts';
import { act } from '@testing-library/react-native';

import {
  asksForACode,
  fakeAuthClient,
  fakePhone,
  person,
  setUpPhone,
  signsInAs,
  tokenOf,
} from '../../../test/fake-auth';
import type * as FakeAuth from '../../../test/fake-auth';
import { renderAppHook, testQueryClient } from '../../../test/render';

import { useAddAccount } from './add-account';

// The fake is required inside, as Jest runs these before the imports above.
jest.mock('@mela/native/auth', () => ({
  createNativeAuth: () =>
    jest.requireActual<typeof FakeAuth>('../../../test/fake-auth').fakeAuthClient,
}));

jest.mock('@mela/api-client', () => ({
  ...jest.requireActual<object>('@mela/api-client'),
  meControllerMe: () => jest.requireActual<typeof FakeAuth>('../../../test/fake-auth').me(),
}));

const ADA = person('Ada Admin', 1);
const FINN = person('Finn Finance', 3);
const PASSWORD = { email: FINN.email, password: 'Admin@123' };

const MESSAGES: AuthMessages = {
  byCode: {},
  unreachable: 'No connection',
  tooManyAttempts: 'Too many tries',
};

/** Ada is signed in, with her answers cached, and opens Add another account. */
async function addingFromAda() {
  const queryClient = testQueryClient();

  queryClient.setQueryData(['orders'], ['an order of Ada’s']);

  const { result } = await renderAppHook(() => useAddAccount(MESSAGES), queryClient);

  return { queryClient, result };
}

beforeEach(() => {
  setUpPhone(ADA);
});

describe('adding another account', () => {
  it('signs it in beside the first, empties what was cached, and goes home as it', async () => {
    signsInAs(FINN);
    const { queryClient, result } = await addingFromAda();

    await act(async () => {
      expect(await result.current.signIn(PASSWORD)).toEqual({
        problem: null,
        needsCode: false,
      });
    });

    expect(fakePhone.inUse).toBe(FINN);
    expect(fakePhone.signedIn).toEqual([ADA, FINN]);
    expect(queryClient.getQueryData(['orders'])).toBeUndefined();
    expect(result.current.next).toBe('home');
  });

  it('stays put, holding no session, while two-step asks for the code', async () => {
    asksForACode();
    const { result } = await addingFromAda();

    await act(async () => {
      expect(await result.current.signIn(PASSWORD)).toEqual({ problem: null, needsCode: true });
    });

    expect(fakePhone.inUse).toBeNull();
    expect(result.current.isAwaitingCode).toBe(true);
    expect(result.current.next).toBeNull();
  });

  it('goes back to the account that was in use when the code is never given', async () => {
    asksForACode();
    const { result } = await addingFromAda();

    await act(async () => {
      await result.current.signIn(PASSWORD);
    });
    await act(async () => {
      result.current.goBack();
      await Promise.resolve();
    });

    expect(fakeAuthClient.multiSession.setActive).toHaveBeenCalledWith({
      sessionToken: tokenOf(ADA),
    });
    expect(fakePhone.inUse).toBe(ADA);
    expect(result.current.next).toBe('home');
  });

  it("goes to sign-in when the account that was in use can't be opened again", async () => {
    asksForACode();
    const { result } = await addingFromAda();

    await act(async () => {
      await result.current.signIn(PASSWORD);
    });
    // Signed out of on another device meanwhile, so the API no longer has its session.
    fakePhone.signedIn = [];
    await act(async () => {
      result.current.goBack();
      await Promise.resolve();
    });

    expect(fakePhone.inUse).toBeNull();
    expect(result.current.next).toBe('sign-in');
  });
});
