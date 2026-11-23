import { preferencesQueryOf, useChangePreference } from '@mela/native/preferences';
import { CAN_TAKE_PUSHES, pushPermissionQuery, useAskForPushes } from '@mela/native/push';
import { useQuery } from '@tanstack/react-query';
import { openSettings } from 'expo-linking';
import { Stack } from 'expo-router';
import { useTranslations } from 'use-intl';

import { NotificationsScreen } from '../features/notifications/notifications-screen';
import { accountFamilySessionsQuery } from '../shared/family/family-api';
import { api, useCurrentSession } from '../shared/session';

const preferencesQuery = preferencesQueryOf(api);

/** Account › Notifications: the phone's permission and the account's switches (decision 1050). */
export default function NotificationsRoute() {
  const t = useTranslations('notifications');
  const { isSignedIn } = useCurrentSession();
  const permission = useQuery(pushPermissionQuery).data;
  const preferences = useQuery({ ...preferencesQuery, enabled: isSignedIn }).data;
  const families = useQuery({ ...accountFamilySessionsQuery, enabled: isSignedIn }).data;
  const askForPushes = useAskForPushes();
  const change = useChangePreference(api, t('failed'));

  return (
    <>
      <Stack.Screen options={{ title: t('title') }} />
      <NotificationsScreen
        canTakePushes={CAN_TAKE_PUSHES}
        hasFunctions={(families?.length ?? 0) > 0}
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
