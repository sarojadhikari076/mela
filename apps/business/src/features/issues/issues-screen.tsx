import { ISSUE_STATUSES, type IssueSummary } from '@mela/contracts';
import { formatDateTimeIn } from '@mela/i18n';
import { Text } from '@mela/native/text';
import { Chip, SearchField } from 'heroui-native';
import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { useLocale, useTranslations } from 'use-intl';

import { Choice } from '../../shared/choice';
import { PagedList } from '../../shared/paged-list';

import type { IssueFilter } from './issues-query';

export type IssuesScreenProps = {
  header: ReactNode;
  search: string;
  onSearch: (search: string) => void;
  status: IssueFilter;
  onStatus: (status: IssueFilter) => void;
  /** Undefined until the API has answered. */
  issues: IssueSummary[] | undefined;
  failed: boolean;
  onRetry: () => void;
  hasMore: boolean;
  onMore: () => void;
  isRefreshing: boolean;
  onRefresh: () => void;
  timeZone: string;
  onOpen: (issueId: string) => void;
};

type IssueLineProps = { issue: IssueSummary; timeZone: string; onOpen: (issueId: string) => void };

/** One issue: what it's about, its reference, kind and event, and whether it's urgent or waiting. */
function IssueLine({ issue, timeZone, onOpen }: IssueLineProps) {
  const t = useTranslations('issues');
  const language = useLocale();

  return (
    <Pressable
      accessibilityRole="button"
      className="gap-1 py-3"
      onPress={() => {
        onOpen(issue.id);
      }}
    >
      <View className="flex-row items-center gap-2">
        <Text className="flex-1 text-base font-medium text-foreground" numberOfLines={2}>
          {issue.summary}
        </Text>
        {issue.priority === 'URGENT' && (
          <Chip color="danger" size="sm" variant="soft">
            {t('urgent')}
          </Chip>
        )}
      </View>
      <Text className="text-sm text-muted" numberOfLines={2}>
        {`${issue.reference} · ${t(`kind.${issue.kind}`)} · ${issue.eventName}`}
      </Text>
      <View className="flex-row flex-wrap items-center gap-2">
        <Chip color={issue.status === 'RESOLVED' ? 'success' : 'default'} size="sm" variant="soft">
          {t(`status.${issue.status}`)}
        </Chip>
        {issue.needsReply && (
          <Chip color="warning" size="sm" variant="soft">
            {t('waiting')}
          </Chip>
        )}
        <Text className="text-xs text-muted">
          {`${issue.assigneeName || t('nobody')} · ${formatDateTimeIn(issue.lastActivityAt, {
            timeZone,
            language,
          })}`}
        </Text>
      </View>
    </Pressable>
  );
}

/** The statuses to narrow by: still to do, each status, or everything. */
const FILTERS: readonly IssueFilter[] = ['ACTIVE', ...ISSUE_STATUSES, 'ALL'];

/**
 * The Issues tab (doc 23's M5), the dashboard's inbox on a phone: lost property and problems
 * attendees report, and what the team logs, what's still to do first, found by reference, name,
 * email, summary or item, a page at a time. Each opens with its thread.
 */
export function IssuesScreen(props: IssuesScreenProps) {
  const t = useTranslations('issues');
  const { timeZone, onOpen } = props;
  const label = (status: IssueFilter) =>
    status === 'ACTIVE'
      ? t('filter.stillToDo')
      : status === 'ALL'
        ? t('filter.everything')
        : t(`status.${status}`);

  return (
    <PagedList
      failed={props.failed}
      hasMore={props.hasMore}
      isRefreshing={props.isRefreshing}
      keyOf={({ id }) => id}
      onMore={props.onMore}
      onRefresh={props.onRefresh}
      onRetry={props.onRetry}
      render={(issue) => <IssueLine issue={issue} onOpen={onOpen} timeZone={timeZone} />}
      rows={props.issues}
      top={
        <View className="gap-4 pb-2">
          {props.header}
          <SearchField onChange={props.onSearch} value={props.search}>
            <SearchField.Group>
              <SearchField.SearchIcon />
              <SearchField.Input
                accessibilityLabel={t('search')}
                autoCapitalize="none"
                autoComplete="off"
                autoCorrect={false}
                placeholder={t('search')}
              />
              <SearchField.ClearButton />
            </SearchField.Group>
          </SearchField>
          <Choice
            label={t('filter.status')}
            onChange={props.onStatus}
            options={FILTERS.map((value) => ({ value, label: label(value) }))}
            value={props.status}
          />
        </View>
      }
      words={{
        emptyTitle:
          props.status === 'ACTIVE' && props.search === '' ? t('noneTitle') : t('noMatch'),
        emptyHint:
          props.status === 'ACTIVE' && props.search === '' ? t('noneHint') : t('noMatchHint'),
        failed: t('failed'),
        retry: t('retry'),
      }}
    />
  );
}
