import { MAX_CONTACTS_INVITED_AT_ONCE } from '@mela/contracts';
import { usePull } from '@mela/native/pull';
import { useToast } from '@mela/native/toast';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Stack, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslations } from 'use-intl';

import { CloseButton } from '../../shared/close-button';
import { addressBookQuery, inviteContacts } from '../../shared/contacts-calls';
import { useFunctionWords } from '../../shared/family/function-words';
import { guestsQuery, type GuestsCalls } from '../../shared/family/guests-calls';
import { useProblemWords } from '../../shared/problem-words';

import { invitedContacts } from './contact-picking';
import { findsContact, useContactRow } from './contact-words';
import { PickListScreen } from './pick-list';

type ContactPickerRouteProps = { calls: GuestsCalls };

/**
 * Inviting from the account's contacts, a page sheet over a function's guests (decisions 1127, ADR
 * 0015): each picked becomes a household copying its name, count, mobile and address, the guests
 * and the headcount are read again, and the sheet closes on the list with how many were invited.
 * With no contacts yet, it offers bringing them in from the phone.
 */
export function ContactPickerRoute({ calls }: ContactPickerRouteProps) {
  const t = useTranslations('contacts');
  const common = useTranslations('common');
  const words = useFunctionWords();
  const router = useRouter();
  const queryClient = useQueryClient();
  const problemWords = useProblemWords();
  const { toast } = useToast();
  const rowOf = useContactRow();
  const list = useQuery(addressBookQuery);
  const guests = useQuery(guestsQuery(calls));
  const invited = useMemo(() => invitedContacts(guests.data?.households ?? []), [guests.data]);
  const items = list.data?.contacts.map(rowOf) ?? null;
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
      label: t('invitedNow', {
        count: result.invited,
        shown: words.digits(String(result.invited)),
      }),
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
      <PickListScreen
        actLabel={(count) => t('invite', { count, shown: words.digits(String(count)) })}
        finds={findsContact}
        isBusy={isInviting}
        isFailing={list.isError && list.data === undefined}
        isRefreshing={pull.isRefreshing}
        items={items}
        most={MAX_CONTACTS_INVITED_AT_ONCE}
        onAct={(ids) => void invite(ids)}
        onRefresh={pull.onRefresh}
        onRetry={() => void list.refetch()}
        problem={problem}
        tags={list.data?.tags}
        taken={invited}
        takenLabel={t('alreadyInvited')}
        words={{ emptyTitle: t('none'), emptyHint: t('noneHint'), failed: t('loadFailed') }}
      />
    </>
  );
}
