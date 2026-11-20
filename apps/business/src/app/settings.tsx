import { useThemeChoice } from '@mela/native/appearance';
import { useRouter } from 'expo-router';

import { SettingsScreen } from '../features/settings/settings-screen';
import { useAppLock } from '../shared/app-lock';
import { PHONE } from '../shared/phone';
import { useChooseLanguage, useCurrentSession } from '../shared/session';

export default function SettingsRoute() {
  const router = useRouter();
  const { user } = useCurrentSession();
  const chooseLanguage = useChooseLanguage();
  const [theme, chooseTheme] = useThemeChoice(PHONE);
  const lock = useAppLock();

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
      theme={theme}
    />
  );
}
