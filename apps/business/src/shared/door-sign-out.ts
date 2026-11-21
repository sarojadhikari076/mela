import { Alert } from 'react-native';
import { useTranslations } from 'use-intl';

import { unsentScans } from './door-store';
import { useSignOut } from './session';

/**
 * Asks before signing out deletes scans the door hasn't sent (doc 23, decision 1005): these
 * accounts', or every account's on the phone. True to go ahead.
 */
export function useAskBeforeLosingScans(): (userIds?: string[]) => Promise<boolean> {
  const t = useTranslations('door.signOut');

  return async (userIds) => {
    const count = await unsentScans(userIds).catch(() => 0);

    if (count === 0) {
      return true;
    }

    return new Promise((resolve) => {
      Alert.alert(
        t('title'),
        t('body', { count }),
        [
          {
            text: t('keep'),
            style: 'cancel',
            onPress: () => {
              resolve(false);
            },
          },
          {
            text: t('anyway'),
            style: 'destructive',
            onPress: () => {
              resolve(true);
            },
          },
        ],
        {
          cancelable: true,
          onDismiss: () => {
            resolve(false);
          },
        },
      );
    });
  };
}

/** Signing out of every account on the phone, after asking if the door has scans to send. */
export function useSignOutAsking(): () => void {
  const ask = useAskBeforeLosingScans();
  const signOut = useSignOut();

  return () => {
    void ask().then((isSure) => {
      if (isSure) {
        signOut();
      }
    });
  };
}
