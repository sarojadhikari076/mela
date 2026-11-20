import type { AuthMessages } from '@mela/contracts';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { deviceAccountsQuery, useSwitchAccount } from '../../shared/accounts';
import { auth, startAfresh, useCurrentSession } from '../../shared/session';

import { signIn, type SignInFields, type SignInResult } from './sign-in';

/** Where the add-account screen goes next, once it's done. */
export type AddAccountNext = 'home' | 'sign-in' | null;

export type AddAccount = {
  /** Signs another account in; the one in use stays signed in, to switch back to. */
  signIn: (fields: SignInFields) => Promise<SignInResult>;
  /**
   * Two-step asked for a code. Better Auth puts the account in use aside until the code is in,
   * so the code is checked against the account signing in: this phone holds no session meanwhile.
   */
  isAwaitingCode: boolean;
  /** Leaving with a code still asked for: back to the account that was in use. */
  goBack: () => void;
  next: AddAccountNext;
};

/**
 * Adding another account (decision 991). Without two-step it's one sign-in, which the API keeps
 * beside the others. With two-step, the account in use is put aside until the code is in, and
 * going back makes it the one in use again, which its kept copy allows.
 */
export function useAddAccount(messages: AuthMessages): AddAccount {
  const queryClient = useQueryClient();
  const { account, isSignedIn } = useCurrentSession();
  const switchTo = useSwitchAccount();
  const [held] = useState(account?.sessionToken ?? null);
  const [isAwaitingCode, setIsAwaitingCode] = useState(false);
  const [isFinished, setIsFinished] = useState(false);

  async function signInAnother(fields: SignInFields): Promise<SignInResult> {
    const result = await signIn(auth, fields, messages);

    setIsAwaitingCode(result.needsCode);

    if (result.problem === null && !result.needsCode) {
      await startAfresh(queryClient);
      await queryClient.invalidateQueries({ queryKey: deviceAccountsQuery.queryKey });
      setIsFinished(true);
    }

    return result;
  }

  function goBack() {
    if (held === null) {
      return;
    }

    switchTo.mutate(held, {
      onSuccess: () => {
        setIsAwaitingCode(false);
        setIsFinished(true);
      },
    });
  }

  // Home once the account is in use, which after two-step waits on the session being read again.
  const next: AddAccountNext =
    isFinished && isSignedIn ? 'home' : switchTo.isError && !isSignedIn ? 'sign-in' : null;

  return { signIn: signInAnother, isAwaitingCode, goBack, next };
}
