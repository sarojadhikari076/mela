import { useThemeChoice } from '@mela/native/appearance';
import { useQuery } from '@tanstack/react-query';
import { openSettings } from 'expo-linking';
import { useRouter } from 'expo-router';

import { preferencesQuery, useChangePush } from '../features/settings/push-preferences';
import { SettingsScreen } from '../features/settings/settings-screen';
import { useAppLock } from '../shared/app-lock';
import { PHONE } from '../shared/phone';
import {
  CAN_TAKE_PUSHES,
  pushKindsFor,
  pushPermissionQuery,
  useAskForPushes,
} from '../shared/push';
import { useChooseLanguage, useCurrentSession } from '../shared/session';

export default function SettingsRoute() {
  const router = useRouter();
  const { user } = useCurrentSession();
  const chooseLanguage = useChooseLanguage();
  const [theme, chooseTheme] = useThemeChoice(PHONE);
  const lock = useAppLock();
  const permission = useQuery(pushPermissionQuery).data;
  const preferences = useQuery(preferencesQuery).data;
  const askForPushes = useAskForPushes();
  const changePush = useChangePush();

  if (user === null) {
    return null;
  }

  return (
    <SettingsScreen
      isLockOn={lock.isOn}
      language={user.language}
      lockMethodName={lock.methodName}
      onDeleteAccount={() => {
        router.push('/delete-account');
      }}
      onLanguageChange={chooseLanguage}
      onLockChange={(on) => {
        void lock.setOn(on);
      }}
      onThemeChange={chooseTheme}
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
          changePush.mutate({ kind, on });
        },
      }}
      theme={theme}
    />
  );
}
