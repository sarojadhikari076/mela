import { useInfiniteQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { Button } from 'heroui-native';
import { useState } from 'react';
import { useTranslations } from 'use-intl';

import { issueListQuery, type IssueFilter } from '../../features/issues/issues-query';
import { IssuesScreen } from '../../features/issues/issues-screen';
import { useActiveOrganisation } from '../../shared/organisations';
import { TabHeader } from '../../shared/tab-header';
import { usePull } from '../../shared/use-pull';
import { useSettled } from '../../shared/use-settled';

const SEARCH_DELAY_MS = 300;

/** The Issues tab (doc 23's M5): the organisation's inbox, and logging something. */
export default function IssuesRoute() {
  const t = useTranslations('issues');
  const router = useRouter();
  const { organisation } = useActiveOrganisation();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<IssueFilter>('ACTIVE');
  const q = useSettled(search.trim(), SEARCH_DELAY_MS);
  const issues = useInfiniteQuery({
    ...issueListQuery(organisation?.id ?? '', q, status),
    enabled: organisation !== null,
  });
  const pull = usePull(issues.refetch);

  return (
    <IssuesScreen
      failed={issues.isError}
      hasMore={issues.hasNextPage}
      header={
        <TabHeader
          action={
            <Button
              onPress={() => {
                router.push('/issue-log');
              }}
              size="sm"
            >
              {t('logAction')}
            </Button>
          }
          title={t('tab')}
        />
      }
      isRefreshing={pull.isRefreshing}
      issues={issues.data?.pages.flatMap(({ items }) => items)}
      onMore={() => {
        if (!issues.isFetchingNextPage) {
          void issues.fetchNextPage();
        }
      }}
      onOpen={(issueId) => {
        router.push({ pathname: '/issue/[id]', params: { id: issueId } });
      }}
      onRefresh={pull.onRefresh}
      onRetry={() => {
        void issues.refetch();
      }}
      onSearch={setSearch}
      onStatus={setStatus}
      search={search}
      status={status}
      timeZone={organisation?.timeZone ?? 'Asia/Kathmandu'}
    />
  );
}
