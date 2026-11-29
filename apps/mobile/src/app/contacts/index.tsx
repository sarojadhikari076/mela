import { confirm, showMenu } from '@mela/native/action-menu';
import { usePull } from '@mela/native/pull';
import { useToast } from '@mela/native/toast';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Stack, useRouter } from 'expo-router';
import { useTranslations } from 'use-intl';

import { ContactsScreen } from '../../features/contacts/contacts-screen';
import { addressBookQuery, removeContact } from '../../shared/contacts-calls';
import { FunctionNotOpen } from '../../shared/family/with-function';
import { useProblemWords } from '../../shared/problem-words';
import { useCurrentSession } from '../../shared/session';

/** The account's contacts (ADR 0015): the people it invites, kept once for every function. */
export default function ContactsRoute() {
  const t = useTranslations('contacts');
  const common = useTranslations('common');
  const router = useRouter();
  const queryClient = useQueryClient();
  const problemWords = useProblemWords();
  const { toast } = useToast();
  const { isRestoring, isSignedIn } = useCurrentSession();
  const list = useQuery({ ...addressBookQuery, enabled: isSignedIn });
  const pull = usePull(list.refetch);

  if (!isRestoring && !isSignedIn) {
    return <FunctionNotOpen access="signedOut" retryTo="/contacts" />;
  }

  return (
    <>
      <Stack.Screen options={{ title: t('title') }} />
      <ContactsScreen
        isFailing={list.isError && list.data === undefined}
        isRefreshing={pull.isRefreshing}
        list={list.data}
        onAdd={() => {
          router.push('/contacts/new');
        }}
        onImport={() => {
          router.push('/contacts/import');
        }}
        onOpen={(contact) => {
          showMenu({
            title: contact.name,
            cancel: common('cancel'),
            actions: [
              {
                label: t('edit'),
                onPress: () => {
                  router.push({ pathname: '/contacts/[id]', params: { id: contact.id } });
                },
              },
              {
                label: t('remove'),
                isDestructive: true,
                onPress: () => {
                  confirm({
                    title: t('removeAsk', { name: contact.name }),
                    message: t('removeBody'),
                    yes: t('remove'),
                    no: common('cancel'),
                    onYes: () =>
                      void removeContact(contact.id).then(async (result) => {
                        if (!result.ok) {
                          toast.show({ variant: 'danger', label: problemWords(result) });
                          return;
                        }

                        toast.show({
                          variant: 'success',
                          label: t('removed', { name: contact.name }),
                        });
                        await queryClient.invalidateQueries({
                          queryKey: addressBookQuery.queryKey,
                        });
                      }),
                  });
                },
              },
            ],
          });
        }}
        onRefresh={pull.onRefresh}
        onRetry={() => void list.refetch()}
      />
    </>
  );
}
