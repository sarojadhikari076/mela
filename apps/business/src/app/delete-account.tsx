import { useRouter } from 'expo-router';

import { DeleteAccountScreen } from '../features/settings/delete-account-screen';
import { useDeleteAccount } from '../shared/accounts';
import { useCurrentSession } from '../shared/session';

/**
 * Deleting the account in use, from Settings (decision 994). Done, the next account on the phone
 * is in use and home opens as it; with none, the phone is signed out and sign-in shows.
 */
export default function DeleteAccountRoute() {
  const router = useRouter();
  const { account } = useCurrentSession();
  const deleteAccount = useDeleteAccount();

  if (account === null) {
    return null;
  }

  return (
    <DeleteAccountScreen
      email={account.email}
      onDelete={async (confirmEmail) => {
        const result = await deleteAccount(confirmEmail);

        if (result.outcome === 'deleted' && router.canDismiss()) {
          router.dismissTo('/');
        }

        return result;
      }}
      onKeep={() => {
        router.back();
      }}
    />
  );
}
