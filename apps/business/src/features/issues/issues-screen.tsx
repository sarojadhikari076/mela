import { ISSUE_STATUSES, type IssueSummary } from '@mela/contracts';
import { formatDayMonthIn, formatTimeIn } from '@mela/i18n';
import type { IconName } from '@mela/native/ui/icon';
import { IconTile, type TileTone } from '@mela/native/ui/icon-tile';
import { ListRow } from '@mela/native/ui/row';
import { Chip } from 'heroui-native';
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { useLocale, useTranslations } from 'use-intl';

import { Choice } from '../../shared/choice';
import { ListSearch, PagedList } from '../../shared/paged-list';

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

const DAY_MS = 86_400_000;

type Look = { icon: IconName; tone: TileTone };

/**
 * What an issue's tile says at a glance, most pressing first: urgent red, waiting on the team's
 * reply amber, resolved green, and the rest a quiet speech bubble.
 */
export function issueLook({ priority, status, needsReply }: IssueSummary): Look {
  const isDone = status === 'RESOLVED' || status === 'CLOSED';

  if (priority === 'URGENT' && !isDone) {
    return { icon: 'alert', tone: 'danger' };
  }

  if (needsReply) {
    return { icon: 'message', tone: 'warning' };
  }

  if (status === 'RESOLVED') {
    return { icon: 'checkCircle', tone: 'success' };
  }

  return { icon: status === 'CLOSED' ? 'check' : 'issue', tone: 'neutral' };
}

type IssueChipsProps = { issue: IssueSummary };

/** Only what isn't how an issue usually stands: urgent, waiting for a reply, and a status past open. */
function IssueChips({ issue }: IssueChipsProps) {
  const t = useTranslations('issues');

  return (
    <View className="items-end gap-1">
      {issue.priority === 'URGENT' && (
        <Chip color="danger" size="sm" variant="soft">
          {t('urgent')}
        </Chip>
      )}
      {issue.needsReply && (
        <Chip color="warning" size="sm" variant="soft">
          {t('waiting')}
        </Chip>
      )}
      {issue.status !== 'OPEN' && (
        <Chip color={issue.status === 'RESOLVED' ? 'success' : 'default'} size="sm" variant="soft">
          {t(`status.${issue.status}`)}
        </Chip>
      )}
    </View>
  );
}

type IssueLineProps = {
  issue: IssueSummary;
  timeZone: string;
  /** When the list opened, to tell the last day's issues from older ones: a render reads no clock. */
  now: number;
  onOpen: (issueId: string) => void;
};

/**
 * One issue (decision 1015): its tile toned by what it needs, what it's about, its reference,
 * kind, event and who has it under that, and when it last moved, the time alone for the last day.
 */
function IssueLine({ issue, timeZone, now, onOpen }: IssueLineProps) {
  const t = useTranslations('issues');
  const language = useLocale();
  const look = issueLook(issue);
  const zone = { timeZone, language };
  const isRecent = now - Date.parse(issue.lastActivityAt) < DAY_MS;

  return (
    <ListRow
      leading={<IconTile name={look.icon} tone={look.tone} />}
      onPress={() => {
        onOpen(issue.id);
      }}
      subtitle={[issue.reference, t(`kind.${issue.kind}`), issue.eventName, issue.assigneeName]
        .filter((part) => part !== '')
        .join(' · ')}
      subtitleLines={2}
      title={issue.summary}
      titleLines={2}
      trailing={<IssueChips issue={issue} />}
      valueDetail={
        isRecent
          ? formatTimeIn(issue.lastActivityAt, zone)
          : formatDayMonthIn(issue.lastActivityAt, zone)
      }
    />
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
  const [now] = useState(() => Date.now());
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
      emptyIcon={props.status === 'ACTIVE' && props.search === '' ? 'checkCircle' : 'search'}
      hasLeading
      keyOf={({ id }) => id}
      onMore={props.onMore}
      onRefresh={props.onRefresh}
      onRetry={props.onRetry}
      render={(issue) => <IssueLine issue={issue} now={now} onOpen={onOpen} timeZone={timeZone} />}
      rows={props.issues}
      top={
        <View className="gap-4">
          {props.header}
          <ListSearch label={t('search')} onChange={props.onSearch} value={props.search} />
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
