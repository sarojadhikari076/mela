import { accountControllerRemoveContact, attempt } from '@mela/api-client';
import { showMenu } from '@mela/native/action-menu';
import { useThemeChoice } from '@mela/native/appearance';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useToast } from 'heroui-native';
import { useLocale, useTranslations } from 'use-intl';

import { contactsQuery, useChooseLanguage } from '../../features/account/account-query';
import { AccountScreen, contactText } from '../../features/account/account-screen';
import { PHONE } from '../../shared/phone';
import { api, useCurrentSession, useSignOut } from '../../shared/session';

/** The Account tab: who is signed in, their contacts, language and theme. */
export default function AccountRoute() {
  const t = useTranslations('signIn');
  const words = useTranslations('account');
  const common = useTranslations('common');
  const router = useRouter();
  const queryClient = useQueryClient();
  const language = useLocale();
  const { toast } = useToast();
  const { isSignedIn, user } = useCurrentSession();
  const contacts = useQuery({ ...contactsQuery, enabled: isSignedIn });
  const [theme, setTheme] = useThemeChoice(PHONE);
  const signOut = useSignOut();
  const chooseLanguage = useChooseLanguage(() => {
    toast.show({ variant: 'danger', label: t('unreachable') });
  });

  return (
    <AccountScreen
      contacts={contacts.data}
      language={language}
      onAddContact={() => {
        router.push('/add-contact');
      }}
      onEditName={() => {
        router.push('/name');
      }}
      onRemoveContact={(contact) => {
        showMenu({
          title: words('removeTitle', { contact: contactText(contact) }),
          message: words('removeBody'),
          cancel: common('cancel'),
          actions: [
            {
              label: words('remove'),
              isDestructive: true,
              onPress: () => {
                void attempt(() =>
                  accountControllerRemoveContact({ client: api, path: { id: contact.id ?? '' } }),
                ).then(async (result) => {
                  toast.show(
                    result.ok
                      ? { variant: 'success', label: words('removed') }
                      : { variant: 'danger', label: words('removeFailed') },
                  );
                  await queryClient.invalidateQueries({ queryKey: ['account'] });
                });
              },
            },
          ],
        });
      }}
      onLanguageChange={chooseLanguage}
      onSignIn={() => {
        router.push('/sign-in');
      }}
      onSignOut={signOut}
      onThemeChange={setTheme}
      person={isSignedIn ? { name: user?.name ?? '' } : null}
      theme={theme}
    />
  );
}
