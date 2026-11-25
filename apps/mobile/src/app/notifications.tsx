import { preferencesQueryOf, useChangePreference } from '@mela/native/preferences';
import { CAN_TAKE_PUSHES, pushPermissionQuery, useAskForPushes } from '@mela/native/push';
import { useQuery } from '@tanstack/react-query';
import { openSettings } from 'expo-linking';
import { Stack } from 'expo-router';
import { useTranslations } from 'use-intl';

import { NotificationsScreen } from '../features/notifications/notifications-screen';
import { useFamilyReach } from '../shared/family/use-family';
import { useHomeFunctions } from '../shared/family/use-occasions';
import { api, useCurrentSession } from '../shared/session';

const preferencesQuery = preferencesQueryOf(api);

/** Account › Notifications: the phone's permission and the account's switches (decision 1050). */
export default function NotificationsRoute() {
  const t = useTranslations('notifications');
  const { isSignedIn } = useCurrentSession();
  const permission = useQuery(pushPermissionQuery).data;
  const preferences = useQuery({ ...preferencesQuery, enabled: isSignedIn }).data;
  // A family's pushes are offered to an account on a function, a palace's or its own.
  const hasFunctions = useFamilyReach().functions.length + useHomeFunctions().functions.length > 0;
  const askForPushes = useAskForPushes();
  const change = useChangePreference(api, t('failed'));

  return (
    <>
      <Stack.Screen options={{ title: t('title') }} />
      <NotificationsScreen
        canTakePushes={CAN_TAKE_PUSHES}
        hasFunctions={hasFunctions}
        onAsk={() => {
          void askForPushes();
        }}
        onChange={(kind, on) => {
          change.mutate({ group: 'pushes', kind, on });
        }}
        onOpenPhoneSettings={() => {
          void openSettings();
        }}
        permission={permission}
        pushes={preferences?.pushes}
      />
    </>
  );
}
