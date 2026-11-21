import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';

import { AccountSheet } from '../features/account/account-sheet';
import { deviceAccountsQuery, useSignOutOfAccount, useSwitchAccount } from '../shared/accounts';
import { useAskBeforeLosingScans, useSignOutAsking } from '../shared/door-sign-out';
import { useCurrentSession } from '../shared/session';

/** The account menu as a sheet over home (decision 991). Each way out of it goes home first. */
export default function AccountRoute() {
  const router = useRouter();
  const { account } = useCurrentSession();
  const accounts = useQuery(deviceAccountsQuery);
  const switchAccount = useSwitchAccount();
  const signOutOfAccount = useSignOutOfAccount();
  const signOut = useSignOutAsking();
  const ask = useAskBeforeLosingScans();

  if (account === null) {
    return null;
  }

  const goHome = () => {
    router.dismissTo('/');
  };

  return (
    <AccountSheet
      current={account}
      isSigningOut={signOutOfAccount.isPending}
      onAdd={() => {
        router.replace('/add-account');
      }}
      onOpenSettings={() => {
        router.replace('/settings');
      }}
      onSignOutOfAll={signOut}
      onSignOutOfThis={() => {
        void ask([account.userId]).then((isSure) => {
          if (isSure) {
            signOutOfAccount.mutate(undefined, { onSuccess: goHome });
          }
        });
      }}
      onSwitch={(sessionToken) => {
        switchAccount.mutate(sessionToken, { onSuccess: goHome });
      }}
      others={accounts.data?.filter(({ userId }) => userId !== account.userId)}
      switchingTo={switchAccount.isPending ? switchAccount.variables : null}
    />
  );
}
