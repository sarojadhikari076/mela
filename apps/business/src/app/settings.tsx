import { startPagesFor } from '@mela/contracts';
import { useThemeChoice } from '@mela/native/appearance';
import { CAN_TAKE_PUSHES, pushPermissionQuery } from '@mela/native/push';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useTranslations } from 'use-intl';

import { preferencesQuery } from '../features/settings/push-preferences';
import { SettingsScreen } from '../features/settings/settings-screen';
import { useChangeStartPage } from '../features/settings/start-page';
import { useAppLock } from '../shared/app-lock';
import { organisationPageHref, organisationPagesFor } from '../shared/organisation-pages';
import { useActiveOrganisation } from '../shared/organisations';
import { PHONE } from '../shared/phone';
import { useChooseLanguage, useCurrentSession } from '../shared/session';

/** Settings: the account's head, this phone's choices, and the pages behind them. */
export default function SettingsRoute() {
  const t = useTranslations('settings');
  const router = useRouter();
  const { user } = useCurrentSession();
  const { organisation, isVenue } = useActiveOrganisation();
  const chooseLanguage = useChooseLanguage();
  const [theme, chooseTheme] = useThemeChoice(PHONE);
  const lock = useAppLock();
  const permission = useQuery(pushPermissionQuery).data;
  const preferences = useQuery(preferencesQuery).data;
  const changeStartPage = useChangeStartPage();

  if (user === null) {
    return null;
  }

  const startPages = startPagesFor(user.memberships);

  return (
    <SettingsScreen
      isLockOn={lock.isOn}
      language={user.language}
      lockMethodName={lock.methodName}
      notificationsSummary={
        CAN_TAKE_PUSHES && permission === 'granted' ? t('notificationsOn') : t('notificationsOff')
      }
      onOpenOrganisationPage={(page) => {
        router.push(organisationPageHref(page));
      }}
      organisation={
        organisation && {
          name: organisation.name,
          pages: organisationPagesFor(organisation),
        }
      }
      onDeleteAccount={() => {
        router.push('/delete-account');
      }}
      onOpenConsole={
        user.platformRole === null
          ? undefined
          : () => {
              router.push('/console');
            }
      }
      onLanguageChange={chooseLanguage}
      onStartPageChange={(page) => {
        changeStartPage.mutate(page);
      }}
      startPage={
        preferences && startPages.length > 1
          ? {
              value: preferences.startPage,
              choices: startPages,
              firstTab: isVenue ? 'today' : 'home',
            }
          : null
      }
      onLockChange={(on) => {
        void lock.setOn(on);
      }}
      onOpenNotifications={() => {
        router.push('/notifications');
      }}
      onOpenOrganisations={() => {
        router.push('/my-organisations');
      }}
      onOpenProfile={() => {
        router.push('/profile');
      }}
      onOpenSecurity={() => {
        router.push('/security');
      }}
      onThemeChange={chooseTheme}
      organisationCount={user.memberships.length}
      person={{ name: user.name, email: user.email }}
      theme={theme}
    />
  );
}
