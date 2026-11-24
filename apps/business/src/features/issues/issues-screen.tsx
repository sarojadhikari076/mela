import { ISSUE_STATUSES, type IssueSummary } from '@mela/contracts';
import { formatDayMonthIn, formatTimeIn } from '@mela/i18n';
import type { IconName } from '@mela/native/ui/icon';
import { IconTile, type TileTone } from '@mela/native/ui/icon-tile';
import { ListSearch, PagedList } from '@mela/native/ui/paged-list';
import { ListRow } from '@mela/native/ui/row';
import type { RowAction, RowMenu, RowSwipes } from '@mela/native/ui/row-actions';
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { useLocale, useTranslations } from 'use-intl';

import { Choice } from '../../shared/choice';

import { MOVE_ICONS, NEXT_STATUSES, type IssueChange } from './issue-moves';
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
  /** How many issues match, from the first page, and whether that count is a ceiling. */
  total?: number;
  isTotalCapped?: boolean;
  /** Moves an issue on, or marks it urgent, from its line; absent for a role that can't. */
  onChange?: (issue: IssueSummary, change: IssueChange) => void;
  /** Whether the list is a tab's own page, whose rows may swipe from the start (decision 1082). */
  isTab?: boolean;
};

const DAY_MS = 86_400_000;

type Look = { icon: IconName; tone: TileTone };

/**
 * What an issue's tile says at a glance, most pressing first: urgent red, waiting on the team's
 * reply amber, resolved green, and the rest a quiet speech bubble.
 */
function issueLook({ priority, status, needsReply }: IssueSummary): Look {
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

type IssueWords = ReturnType<typeof useTranslations<'issues'>>;

/**
 * What isn't how an issue usually stands, in words for its second line: urgent, waiting for a
 * reply, a status past open. The tile says the same by its colour; the words say it plainly.
 */
function issueState(issue: IssueSummary, t: IssueWords): string[] {
  return [
    issue.priority === 'URGENT' ? t('urgent') : '',
    issue.needsReply ? t('waiting') : '',
    issue.status === 'OPEN' ? '' : t(`status.${issue.status}`),
  ].filter((part) => part !== '');
}

type IssueLineProps = Pick<IssuesScreenProps, 'onChange' | 'isTab'> & {
  issue: IssueSummary;
  timeZone: string;
  /** When the list opened, to tell the last day's issues from older ones: a render reads no clock. */
  now: number;
  onOpen: (issueId: string) => void;
};

/**
 * What an issue's line offers beyond opening it (decision 1082), as its own page does: each move
 * it can make from where it stands, and whether it is urgent. A swipe from the end makes the main
 * move, resolving what is active or reopening what is done; on the tab, one from the start flips
 * urgent, as Mail flags a message. Assigning needs the people to choose from, so it stays on the page.
 */
function useLineActions({ issue, onOpen, onChange, isTab }: IssueLineProps) {
  const t = useTranslations('issues');
  const cancel = useTranslations('slot');
  const open: RowAction = {
    label: t('row.open'),
    icon: 'chevronRight',
    onPress: () => {
      onOpen(issue.id);
    },
  };

  if (onChange === undefined) {
    const swipes: RowSwipes = {};

    return { swipes, menu: { title: issue.summary, cancel: cancel('cancel'), actions: [open] } };
  }

  const moves: RowAction[] = NEXT_STATUSES[issue.status].map((status) => ({
    label: t(`triage.to.${status}`),
    icon: MOVE_ICONS[status],
    tone: status === 'RESOLVED' ? 'success' : 'neutral',
    onPress: () => {
      onChange(issue, { status });
    },
  }));
  const isUrgent = issue.priority === 'URGENT';
  const urgent: RowAction = {
    label: isUrgent ? t('triage.notUrgent') : t('triage.markUrgent'),
    icon: 'alert',
    tone: 'warning',
    onPress: () => {
      onChange(issue, { priority: isUrgent ? 'NORMAL' : 'URGENT' });
    },
  };
  const main = moves[Math.max(0, NEXT_STATUSES[issue.status].indexOf('RESOLVED'))];
  const swipes: RowSwipes = {
    leading: isTab === true ? urgent : undefined,
    trailing: main ? [main] : [],
  };
  const menu: RowMenu = {
    title: issue.summary,
    cancel: cancel('cancel'),
    actions: [open, ...moves, urgent],
  };

  return { swipes, menu };
}

/**
 * One issue (decision 1015), as a mailbox lists a message: its tile toned by what it needs, what
 * it's about on one line, how it stands with its reference and kind under it in the state's colour,
 * and when it last moved at the end, the time alone for the last day.
 */
function IssueLine(props: IssueLineProps) {
  const { issue, timeZone, now, onOpen } = props;
  const t = useTranslations('issues');
  const { swipes, menu } = useLineActions(props);
  const language = useLocale();
  const look = issueLook(issue);
  const zone = { timeZone, language };
  const isRecent = now - Date.parse(issue.lastActivityAt) < DAY_MS;

  return (
    <ListRow
      leading={<IconTile name={look.icon} tone={look.tone} />}
      menu={menu}
      onPress={() => {
        onOpen(issue.id);
      }}
      // How it stands, then its reference and kind; the event and who has it are on its page.
      subtitle={[...issueState(issue, t), issue.reference, t(`kind.${issue.kind}`)].join(' · ')}
      subtitleTone={
        look.tone === 'danger' ? 'danger' : look.tone === 'warning' ? 'warning' : 'muted'
      }
      swipes={swipes}
      title={issue.summary}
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
      render={(issue) => (
        <IssueLine
          isTab={props.isTab}
          issue={issue}
          now={now}
          onChange={props.onChange}
          onOpen={onOpen}
          timeZone={timeZone}
        />
      )}
      rows={props.issues}
      summary={
        props.total === undefined
          ? undefined
          : t(props.isTotalCapped === true ? 'countCapped' : 'count', { count: props.total })
      }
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
