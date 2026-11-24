import type { AuditCategory } from '@mela/contracts';
import { usePull } from '@mela/native/pull';
import { keepPreviousData, useInfiniteQuery } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import { useState } from 'react';
import { useTranslations } from 'use-intl';

import { activityQuery } from '../features/organisation/activity-query';
import { ActivityScreen } from '../features/organisation/activity-screen';
import { useActiveOrganisation } from '../shared/organisations';
import { useSettled } from '../shared/use-settled';

const SEARCH_DELAY_MS = 300;

/** Settings › Organisation › Activity (decision 1021): the audit log, a page at a time. */
export default function OrganisationActivityRoute() {
  const pages = useTranslations('orgPages');
  const { organisation } = useActiveOrganisation();
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<AuditCategory | null>(null);
  const q = useSettled(search.trim(), SEARCH_DELAY_MS);
  const entries = useInfiniteQuery({
    ...activityQuery(organisation?.id ?? '', q, category),
    enabled: organisation !== null,
    // A new search or area keeps the last answer on screen until its own arrives (1015).
    placeholderData: keepPreviousData,
  });
  const pull = usePull(entries.refetch);

  if (organisation === null) {
    return null;
  }

  return (
    <>
      <Stack.Screen options={{ title: pages('activity') }} />
      <ActivityScreen
        category={category}
        entries={entries.data?.pages.flatMap(({ items }) => items)}
        failed={entries.isError}
        hasMore={entries.hasNextPage}
        isRefreshing={pull.isRefreshing}
        onCategory={setCategory}
        onMore={() => {
          if (!entries.isFetchingNextPage) {
            void entries.fetchNextPage();
          }
        }}
        onRefresh={pull.onRefresh}
        onRetry={() => {
          void entries.refetch();
        }}
        onSearch={setSearch}
        search={search}
        timeZone={organisation.timeZone}
        total={entries.data?.pages[0]}
      />
    </>
  );
}
