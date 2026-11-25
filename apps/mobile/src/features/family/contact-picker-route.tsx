import { usePull } from '@mela/native/pull';
import { useToast } from '@mela/native/toast';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Stack, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslations } from 'use-intl';

import { CloseButton } from '../../shared/close-button';
import { addressBookQuery, inviteContacts } from '../../shared/family/contacts-calls';
import { useFunctionWords } from '../../shared/family/function-words';
import { guestsQuery, type GuestsCalls } from '../../shared/family/guests-calls';
import { useProblemWords } from '../../shared/problem-words';

import { ContactPickerScreen } from './contact-picker-screen';
import { invitedContacts } from './contact-picking';

type ContactPickerRouteProps = { calls: GuestsCalls };

/**
 * Inviting from the account's contacts, a page sheet over a function's guests (decision 1127):
 * each picked becomes a household, the guests and the headcount are read again, and the sheet
 * closes on the list with how many were invited.
 */
export function ContactPickerRoute({ calls }: ContactPickerRouteProps) {
  const t = useTranslations('family.contacts');
  const common = useTranslations('common');
  const words = useFunctionWords();
  const router = useRouter();
  const queryClient = useQueryClient();
  const problemWords = useProblemWords();
  const { toast } = useToast();
  const list = useQuery(addressBookQuery);
  const guests = useQuery(guestsQuery(calls));
  const invited = useMemo(() => invitedContacts(guests.data?.households ?? []), [guests.data]);
  const pull = usePull(() => Promise.all([list.refetch(), guests.refetch()]));
  const [problem, setProblem] = useState<string | null>(null);
  const [isInviting, setInviting] = useState(false);

  const invite = async (contactIds: string[]) => {
    setInviting(true);
    setProblem(null);

    const result = await inviteContacts(calls.occasionId, contactIds);

    if (!result.ok) {
      setInviting(false);
      setProblem(problemWords(result));
      return;
    }

    await Promise.all(calls.keys.map((queryKey) => queryClient.invalidateQueries({ queryKey })));
    toast.show({
      variant: 'success',
      label: t('invited', { count: result.invited, shown: words.digits(String(result.invited)) }),
    });
    router.back();
  };

  return (
    <>
      <Stack.Screen
        options={{
          title: t('pickTitle'),
          headerLeft: () => (
            <CloseButton
              label={common('cancel')}
              onPress={() => {
                router.back();
              }}
            />
          ),
        }}
      />
      <ContactPickerScreen
        invited={invited}
        isFailing={list.isError && list.data === undefined}
        isInviting={isInviting}
        isRefreshing={pull.isRefreshing}
        list={list.data}
        onInvite={(contactIds) => void invite(contactIds)}
        onRefresh={pull.onRefresh}
        onRetry={() => void list.refetch()}
        problem={problem}
      />
    </>
  );
}
