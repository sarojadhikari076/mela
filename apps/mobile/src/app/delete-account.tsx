import { languageOf } from '@mela/contracts';
import { confirm } from '@mela/native/action-menu';
import { useToast } from '@mela/native/toast';
import { useQuery } from '@tanstack/react-query';
import { Stack, useRouter } from 'expo-router';
import { useLocale, useTranslations } from 'use-intl';

import { contactsQuery } from '../features/account/account-query';
import { contactText } from '../features/account/account-screen';
import { DeleteAccountForm } from '../features/rights/delete-account-form';
import { askForDeletionCode, deleteAccount } from '../features/rights/rights-api';
import { PageScroll } from '../shared/page-frame';
import { useProblemWords } from '../shared/problem-words';
import { useCurrentSession, useSignOut } from '../shared/session';

/**
 * Closing the account (decision 1048), a page over Your data. Once the API has deleted it, signing
 * out wipes the phone, as Mela's sign-out always does, and the app is back on Account signed out.
 */
export default function DeleteAccountRoute() {
  const t = useTranslations('myData');
  const common = useTranslations('common');
  const router = useRouter();
  const language = languageOf(useLocale());
  const { toast } = useToast();
  const words = useProblemWords();
  const { isSignedIn } = useCurrentSession();
  const signOut = useSignOut();
  const contacts = useQuery({ ...contactsQuery, enabled: isSignedIn }).data ?? [];
  // The code goes to what the account signs in with: its address once proved, else its mobile.
  const signIn =
    contacts.find(({ id, kind }) => id === null && kind === 'EMAIL') ??
    contacts.find(({ id }) => id === null);

  return (
    <>
      <Stack.Screen options={{ title: t('deleteTitle') }} />
      <PageScroll hasFields>
        <DeleteAccountForm
          onAsk={async () => {
            const asked = await askForDeletionCode(language);

            return asked.ok ? null : words(asked);
          }}
          onDelete={(code) =>
            new Promise((settle) => {
              confirm({
                title: t('confirmTitle'),
                message: t('confirmBody'),
                yes: t('deleteForGood'),
                no: common('cancel'),
                isDestructive: true,
                onNo: () => {
                  settle(null);
                },
                onYes: () => {
                  void deleteAccount(code).then((deleted) => {
                    if (!deleted.ok) {
                      settle(words(deleted));
                      return;
                    }

                    settle(null);
                    router.dismissAll();
                    signOut();
                    toast.show({ variant: 'success', label: t('deleted') });
                  });
                },
              });
            })
          }
          sentTo={signIn ? contactText(signIn) : ''}
        />
      </PageScroll>
    </>
  );
}
