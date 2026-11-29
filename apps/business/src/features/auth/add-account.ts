import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { deviceAccountsQuery } from '../../shared/accounts';
import { startAfresh, useCurrentSession } from '../../shared/session';

/** Where the add-account screen goes next, once it's done. */
export type AddAccountNext = 'home' | null;

export type AddAccount = {
  /** The code is in: another account is signed in, and the one in use stays signed in too. */
  signedIn: () => Promise<void>;
  next: AddAccountNext;
};

/**
 * Adding another account (decision 991). It is one code, which the API keeps beside the other
 * sessions; if the account's role needs two-step, the app asks for it once it is the one in use
 * (ADR 0015), as for any session a code made, so there is nothing to wait for here.
 */
export function useAddAccount(): AddAccount {
  const queryClient = useQueryClient();
  const { isSignedIn } = useCurrentSession();
  const [isFinished, setIsFinished] = useState(false);

  return {
    signedIn: async () => {
      await startAfresh(queryClient);
      await queryClient.invalidateQueries({ queryKey: deviceAccountsQuery.queryKey });
      setIsFinished(true);
    },
    // Home once the account is in use, which waits on the session being read again.
    next: isFinished && isSignedIn ? 'home' : null,
  };
}
