import { accountControllerRemoveContact, attempt } from '@mela/api-client';
import { confirm, showMenu } from '@mela/native/action-menu';
import { useThemeChoice } from '@mela/native/appearance';
import { useToast } from '@mela/native/toast';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { openBrowserAsync } from 'expo-web-browser';
import { useLocale, useTranslations } from 'use-intl';

import { contactsQuery, useChooseLanguage } from '../../features/account/account-query';
import { AccountScreen, contactText } from '../../features/account/account-screen';
import { WEB_URL } from '../../lib/config';
import { unsentGifts } from '../../shared/gift-store';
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
      help={{
        onNotifications: () => {
          router.push('/notifications');
        },
        onProblems: () => {
          router.push('/problems');
        },
        onComplain: () => {
          router.push('/complaints');
        },
        onMyData: () => {
          router.push('/my-data');
        },
        // The storefront's own pages, in the app's language: English has no prefix there.
        onLegal: (page) => {
          void openBrowserAsync(`${WEB_URL}${language === 'ne' ? '/ne' : ''}/${page}`);
        },
      }}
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
      onSignOut={() => {
        // Signing out deletes the phone's own database, and any gifts the table hasn't sent with
        // it, so it asks first, as the door does with unsent scans (decision 1045).
        void unsentGifts().then((count) => {
          if (count === 0) {
            signOut();
            return;
          }

          confirm({
            title: words('signOutGiftsTitle', { count }),
            message: words('signOutGiftsBody'),
            yes: words('signOutGiftsYes'),
            no: common('cancel'),
            onYes: signOut,
          });
        });
      }}
      onThemeChange={setTheme}
      person={isSignedIn ? { name: user?.name ?? '' } : null}
      theme={theme}
    />
  );
}
