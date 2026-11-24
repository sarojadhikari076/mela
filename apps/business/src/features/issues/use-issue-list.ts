import { usePull } from '@mela/native/pull';
import { keepPreviousData, useInfiniteQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';

import { useActiveOrganisation } from '../../shared/organisations';
import { useSettled } from '../../shared/use-settled';

import { issueListQuery, type IssueFilter } from './issues-query';
import type { IssuesScreenProps } from './issues-screen';
import { useIssueChange } from './use-issue-change';

const SEARCH_DELAY_MS = 300;

/**
 * Everything the issues list shows but its header: the organisation's inbox for the Issues tab, or
 * one event's for that event's own page (decision 1023), searched, narrowed by status and paged.
 */
export function useIssueList(eventId: string | null = null): Omit<IssuesScreenProps, 'header'> {
  const router = useRouter();
  const { organisation } = useActiveOrganisation();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<IssueFilter>('ACTIVE');
  const q = useSettled(search.trim(), SEARCH_DELAY_MS);
  const issues = useInfiniteQuery({
    ...issueListQuery(organisation?.id ?? '', q, status, eventId),
    enabled: organisation !== null,
    // A new search or status keeps the last answer on screen until its own arrives (1015).
    placeholderData: keepPreviousData,
  });
  const pull = usePull(issues.refetch);
  const onChange = useIssueChange(organisation);
  const firstPage = issues.data?.pages[0];

  return {
    failed: issues.isError,
    hasMore: issues.hasNextPage,
    isRefreshing: pull.isRefreshing,
    issues: issues.data?.pages.flatMap(({ items }) => items),
    onMore: () => {
      if (!issues.isFetchingNextPage) {
        void issues.fetchNextPage();
      }
    },
    isTab: eventId === null,
    isTotalCapped: firstPage?.isTotalCapped,
    onChange,
    total: firstPage?.total,
    onOpen: (issueId) => {
      router.push({ pathname: '/issue/[id]', params: { id: issueId } });
    },
    onRefresh: pull.onRefresh,
    onRetry: () => {
      void issues.refetch();
    },
    onSearch: setSearch,
    onStatus: setStatus,
    search,
    status,
    timeZone: organisation?.timeZone ?? 'Asia/Kathmandu',
  };
}
