import { formatDate } from '@mela/i18n';
import { usePull } from '@mela/native/pull';
import { ListSearch, PagedList } from '@mela/native/ui/paged-list';
import { ListRow } from '@mela/native/ui/row';
import { keepPreviousData, useInfiniteQuery } from '@tanstack/react-query';
import { Stack, useRouter } from 'expo-router';
import { Chip } from 'heroui-native';
import { useState } from 'react';
import { View } from 'react-native';

import { countWords } from '../features/console/console-lists';
import { peopleQuery, type PeopleFilter } from '../features/console/directory-queries';
import { Choice } from '../shared/choice';
import { useSettled } from '../shared/use-settled';

const SEARCH_DELAY_MS = 300;
const EVERYONE = 'ALL';

const FILTERS = [
  { value: EVERYONE, label: 'Everyone' },
  { value: 'staff', label: 'Mela staff' },
  { value: 'disabled', label: 'Disabled' },
  { value: 'no-organization', label: 'In no organisation' },
] as const;

/**
 * Everyone with an account (decision 1031), found by name or email, narrowed to Mela's staff, the
 * disabled, or those in no organisation, each opening their page.
 */
export default function ConsolePeopleRoute() {
  const router = useRouter();
  const [filter, setFilter] = useState<PeopleFilter | null>(null);
  const [search, setSearch] = useState('');
  const q = useSettled(search.trim(), SEARCH_DELAY_MS);
  const people = useInfiniteQuery({ ...peopleQuery(filter, q), placeholderData: keepPreviousData });
  const pull = usePull(people.refetch);

  return (
    <>
      <Stack.Screen options={{ title: 'People' }} />
      <PagedList
        emptyIcon="team"
        failed={people.isError}
        hasMore={people.hasNextPage}
        isRefreshing={pull.isRefreshing}
        keyOf={({ id }) => id}
        onMore={() => {
          if (!people.isFetchingNextPage) {
            void people.fetchNextPage();
          }
        }}
        onRefresh={pull.onRefresh}
        onRetry={() => {
          void people.refetch();
        }}
        render={(person) => (
          <ListRow
            onPress={() => {
              router.push({ pathname: '/console-person', params: { id: person.id } });
            }}
            subtitle={person.email}
            title={person.name}
            trailing={
              person.disabledAt === null ? undefined : (
                <Chip color="danger" size="sm" variant="soft">
                  Disabled
                </Chip>
              )
            }
            // When they last signed in, once they have: "never" on every new account is noise.
            valueDetail={person.lastSignInAt === null ? undefined : formatDate(person.lastSignInAt)}
          />
        )}
        rows={people.data?.pages.flatMap(({ items }) => items)}
        summary={countWords(people.data?.pages[0], 'person', 'people')}
        top={
          <View className="gap-4">
            <ListSearch label="Name or email" onChange={setSearch} value={search} />
            <Choice
              label="Show"
              onChange={(value) => {
                setFilter(value === EVERYONE ? null : value);
              }}
              options={FILTERS}
              value={filter ?? EVERYONE}
            />
          </View>
        }
        words={{
          emptyTitle: 'Nobody found',
          emptyHint: 'Try another name or email.',
          failed: 'People couldn’t be read.',
          retry: 'Try again',
        }}
      />
    </>
  );
}
