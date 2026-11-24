import { formatMoney, PAYOUT_LABELS } from '@mela/i18n';
import { usePull } from '@mela/native/pull';
import { ListSearch, PagedList } from '@mela/native/ui/paged-list';
import { ListRow } from '@mela/native/ui/row';
import { keepPreviousData, useInfiniteQuery } from '@tanstack/react-query';
import { Stack, useRouter } from 'expo-router';
import { Chip } from 'heroui-native';
import { useState } from 'react';
import { View } from 'react-native';

import { countWords } from '../features/console/console-lists';
import { organisationsQuery, type OrganisationFilter } from '../features/console/directory-queries';
import { Choice } from '../shared/choice';
import { useSettled } from '../shared/use-settled';

const SEARCH_DELAY_MS = 300;
const EVERY = 'ALL';

const FILTERS = [
  { value: EVERY, label: 'All' },
  { value: 'active', label: 'Active' },
  { value: 'suspended', label: 'Suspended' },
] as const;

/**
 * Every organisation on Mela (decision 1031), found by name, active or suspended: its owner, its
 * events and how it's paid out, and what buyers have paid it, each opening its page.
 */
export default function ConsoleOrganisationsRoute() {
  const router = useRouter();
  const [status, setStatus] = useState<OrganisationFilter | null>(null);
  const [search, setSearch] = useState('');
  const q = useSettled(search.trim(), SEARCH_DELAY_MS);
  const organisations = useInfiniteQuery({
    ...organisationsQuery(status, q),
    placeholderData: keepPreviousData,
  });
  const pull = usePull(organisations.refetch);

  return (
    <>
      <Stack.Screen options={{ title: 'Organisations' }} />
      <PagedList
        emptyIcon="organisations"
        failed={organisations.isError}
        hasMore={organisations.hasNextPage}
        isRefreshing={pull.isRefreshing}
        keyOf={({ id }) => id}
        onMore={() => {
          if (!organisations.isFetchingNextPage) {
            void organisations.fetchNextPage();
          }
        }}
        onRefresh={pull.onRefresh}
        onRetry={() => {
          void organisations.refetch();
        }}
        render={(organisation) => {
          const [gross] = organisation.gross;

          return (
            <ListRow
              onPress={() => {
                router.push({ pathname: '/console-organisation', params: { id: organisation.id } });
              }}
              subtitle={[
                organisation.ownerName ?? 'No owner',
                `${String(organisation.publishedEventCount)} on sale`,
                `Stripe ${PAYOUT_LABELS[organisation.payouts].toLowerCase()}`,
              ].join(' · ')}
              title={organisation.name}
              trailing={
                organisation.suspendedAt === null ? undefined : (
                  <Chip color="danger" size="sm" variant="soft">
                    Suspended
                  </Chip>
                )
              }
              value={gross === undefined ? undefined : formatMoney(gross)}
            />
          );
        }}
        rows={organisations.data?.pages.flatMap(({ items }) => items)}
        summary={countWords(organisations.data?.pages[0], 'organisation', 'organisations')}
        top={
          <View className="gap-4">
            <ListSearch label="Search organisations" onChange={setSearch} value={search} />
            <Choice
              label="Show"
              onChange={(value) => {
                setStatus(value === EVERY ? null : value);
              }}
              options={FILTERS}
              value={status ?? EVERY}
            />
          </View>
        }
        words={{
          emptyTitle: 'No organisations found',
          emptyHint: 'Try another name.',
          failed: 'The organisations couldn’t be read.',
          retry: 'Try again',
        }}
      />
    </>
  );
}
