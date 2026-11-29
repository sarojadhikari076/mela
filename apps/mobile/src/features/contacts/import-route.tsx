import { MAX_CONTACTS_IMPORTED_AT_ONCE } from '@mela/contracts';
import { Text } from '@mela/native/text';
import { useToast } from '@mela/native/toast';
import { EmptyState } from '@mela/native/ui/empty-state';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { openSettings } from 'expo-linking';
import { Stack, useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { useTranslations } from 'use-intl';

import { CloseButton } from '../../shared/close-button';
import { addressBookQuery, importContacts } from '../../shared/contacts-calls';
import { useFunctionWords } from '../../shared/family/function-words';
import { Centred } from '../../shared/page-frame';
import { useProblemWords } from '../../shared/problem-words';

import { findsPerson } from './contact-picking';
import { readPhoneBook } from './phone-book';
import { keptAlready } from './phone-matches';
import type { PhonePerson } from './phone-people';
import { PickListScreen, type PickItem } from './pick-list';

/** A person from the phone as a pick list's row: their name, and how they are reached. */
type PhoneItem = PickItem & { person: PhonePerson };

const itemOf = (person: PhonePerson): PhoneItem => ({
  id: person.id,
  title: person.name,
  subtitle: [person.phone, person.email].filter((part) => part !== '').join(' · '),
  tags: [],
  person,
});

const findsItem = ({ person }: PhoneItem, query: string) =>
  findsPerson({ name: person.name, phone: person.phone, email: person.email }, query);

/** Read once a sheet opens: the phone asks its own permission the first time. */
const phoneBookQuery = {
  queryKey: ['phone-book'],
  queryFn: readPhoneBook,
  gcTime: 0,
  staleTime: 0,
};

/**
 * Bringing contacts in from the phone's own address book (ADR 0015), a page sheet over the
 * contacts: the phone asks the person first; only the people they pick leave the phone, each with
 * a name and the mobile or address the phone holds; those kept already show as kept.
 */
export function ImportContactsRoute() {
  const t = useTranslations('contacts');
  const common = useTranslations('common');
  const words = useFunctionWords();
  const router = useRouter();
  const queryClient = useQueryClient();
  const problemWords = useProblemWords();
  const { toast } = useToast();
  const book = useQuery(phoneBookQuery);
  const kept = useQuery(addressBookQuery);
  const [problem, setProblem] = useState<string | null>(null);
  const [isKeeping, setKeeping] = useState(false);
  const people = book.data?.state === 'read' ? book.data.people : null;

  const keep = async (ids: string[]) => {
    const picked = (people ?? []).filter(({ id }) => ids.includes(id));

    setKeeping(true);
    setProblem(null);

    const result = await importContacts({
      country: 'NP',
      contacts: picked.map(({ name, phone, email }) => ({ name, phone, email })),
    });

    if (!result.ok) {
      setKeeping(false);
      setProblem(problemWords(result));
      return;
    }

    await queryClient.invalidateQueries({ queryKey: addressBookQuery.queryKey });
    toast.show({
      variant: 'success',
      label: t('imported', { added: result.added, shownAdded: words.digits(String(result.added)) }),
    });
    router.back();
  };

  const header = (
    <Stack.Screen
      options={{
        title: t('importTitle'),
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
  );

  if (book.data?.state === 'denied') {
    return (
      <>
        {header}
        <Centred>
          <EmptyState
            action={{
              label: t('permissionSettings'),
              icon: 'settings',
              onPress: () => void openSettings(),
            }}
            description={t('permissionDenied')}
            icon="guests"
            title={t('permissionTitle')}
          />
        </Centred>
      </>
    );
  }

  return (
    <>
      {header}
      <PickListScreen
        actLabel={(count) => t('importAction', { count, shown: words.digits(String(count)) })}
        finds={findsItem}
        isBusy={isKeeping}
        isFailing={book.isError}
        isRefreshing={false}
        items={people?.map(itemOf) ?? null}
        lead={
          <View className="pb-1">
            <Text className="text-base text-muted">{t('importLead')}</Text>
          </View>
        }
        most={MAX_CONTACTS_IMPORTED_AT_ONCE}
        onAct={(ids) => void keep(ids)}
        onRefresh={() => void book.refetch()}
        onRetry={() => void book.refetch()}
        problem={problem}
        taken={people && kept.data ? keptAlready(people, kept.data.contacts) : undefined}
        takenLabel={t('alreadyKept')}
        words={{
          emptyTitle: t('phoneBookEmpty'),
          emptyHint: t('phoneBookEmptyHint'),
          failed: t('loadFailed'),
        }}
      />
    </>
  );
}
