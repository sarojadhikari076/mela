import { meControllerUpdate } from '@mela/api-client';
import { View } from 'react-native';

import { useAccountCall } from '../../shared/account-call';
import { api, useCurrentSession } from '../../shared/session';

import { NameScreen } from './name-screen';

type NameAskerProps = { onSignOut: () => void };

/**
 * Over the app while the signed-in account has no name (ADR 0015): a code makes an account with
 * none, and it is asked before anything else, then the app is as it would have been. Nothing
 * while signed out, or before the account has been read.
 */
export function NameAsker({ onSignOut }: NameAskerProps) {
  const { user } = useCurrentSession();
  const call = useAccountCall();

  if (user === null || user.name.trim() !== '') {
    return null;
  }

  return (
    <View className="absolute inset-0">
      <NameScreen
        onSend={(name) => call(() => meControllerUpdate({ client: api, body: { name } }))}
        onSignOut={onSignOut}
      />
    </View>
  );
}
