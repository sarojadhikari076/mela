import { CAN_TAKE_PUSHES, pushPermissionQuery, useAskForPushes } from '@mela/native/push';
import { useQuery } from '@tanstack/react-query';
import { openSettings } from 'expo-linking';
import { Stack } from 'expo-router';
import { useTranslations } from 'use-intl';

import { NotificationsScreen } from '../features/settings/notifications-screen';
import { preferencesQuery, useChangePreference } from '../features/settings/push-preferences';
import { emailKindsFor, pushKindsFor } from '../shared/push';
import { useCurrentSession } from '../shared/session';

/** Settings › Notifications: the pushes and emails the account gets (decisions 846 and 1001). */
export default function NotificationsRoute() {
  const t = useTranslations('settings');
  const { user } = useCurrentSession();
  const permission = useQuery(pushPermissionQuery).data;
  const preferences = useQuery(preferencesQuery).data;
  const askForPushes = useAskForPushes();
  const change = useChangePreference();

  if (user === null) {
    return null;
  }

  return (
    <>
      <Stack.Screen options={{ title: t('notifications') }} />
      <NotificationsScreen
        emails={{
          kinds: emailKindsFor(user),
          emails: preferences?.emails,
          onChange: (kind, on) => {
            change.mutate({ group: 'emails', kind, on });
          },
        }}
        pushes={{
          permission,
          canTakePushes: CAN_TAKE_PUSHES,
          kinds: pushKindsFor(user),
          pushes: preferences?.pushes,
          onAsk: () => {
            void askForPushes();
          },
          onOpenPhoneSettings: () => {
            void openSettings();
          },
          onChange: (kind, on) => {
            change.mutate({ group: 'pushes', kind, on });
          },
        }}
      />
    </>
  );
}
