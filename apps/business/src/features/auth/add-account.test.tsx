import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { act } from '@testing-library/react-native';

import { fakePhone, person, setUpPhone, signsInAs } from '../../../test/fake-auth';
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

/** Ada is signed in, with her answers cached, and opens Add another account. */
async function addingFromAda() {
  const queryClient = testQueryClient();

  queryClient.setQueryData(['orders'], ['an order of Ada’s']);

  const { result } = await renderAppHook(() => useAddAccount(), queryClient);

  return { queryClient, result };
}

beforeEach(() => {
  setUpPhone(ADA);
});

describe('adding another account (ADR 0015)', () => {
  it('keeps it beside the first, empties what was cached, and goes home as it', async () => {
    const { queryClient, result } = await addingFromAda();

    // What the code does on the API: a session for Finn, Ada's kept beside it.
    signsInAs(FINN);
    await fakeSignIn();
    await act(async () => {
      await result.current.signedIn();
    });

    expect(fakePhone.inUse).toBe(FINN);
    expect(fakePhone.signedIn).toEqual([ADA, FINN]);
    expect(queryClient.getQueryData(['orders'])).toBeUndefined();
    expect(result.current.next).toBe('home');
  });

  it('stays where it is until the code is in', async () => {
    const { result } = await addingFromAda();

    expect(result.current.next).toBeNull();
  });
});

/** Runs the sign-in the fake stands in for, as the code screen's call does. */
async function fakeSignIn() {
  const { fakeAuthClient } = jest.requireActual<typeof FakeAuth>('../../../test/fake-auth');

  await act(async () => {
    await fakeAuthClient.signIn.emailOtp({ email: FINN.email, otp: '123456' });
  });
}
