import { AUDIT_CATEGORIES, type AuditCategory, type AuditEntry } from '@mela/contracts';
import { describeAuditEntry, formatDayMonthIn, formatTimeIn } from '@mela/i18n';
import { ListSearch, PagedList } from '@mela/native/ui/paged-list';
import { ListRow } from '@mela/native/ui/row';
import { View } from 'react-native';
import { useLocale, useTranslations } from 'use-intl';

import { Choice } from '../../shared/choice';
import { countArgs, type ListTotal } from '../../shared/paging';

export type ActivityScreenProps = {
  search: string;
  onSearch: (search: string) => void;
  category: AuditCategory | null;
  onCategory: (category: AuditCategory | null) => void;
  /** Undefined until the API has answered. */
  entries: AuditEntry[] | undefined;
  timeZone: string;
  failed: boolean;
  onRetry: () => void;
  hasMore: boolean;
  onMore: () => void;
  isRefreshing: boolean;
  onRefresh: () => void;
  /** The first page, which says how many entries there are in all. */
  total?: ListTotal;
};

const EVERYTHING = 'ALL';

type EntryLineProps = { entry: AuditEntry; timeZone: string };

/** One thing that happened: what, in a sentence; who did it, and when, under it. */
function EntryLine({ entry, timeZone }: EntryLineProps) {
  const t = useTranslations('audit');
  const roles = useTranslations('roles');
  const language = useLocale();
  const when = `${formatDayMonthIn(entry.at, { timeZone, language })}, ${formatTimeIn(entry.at, { timeZone, language })}`;

  return (
    <ListRow
      subtitle={`${entry.actorName} · ${when}`}
      title={describeAuditEntry(entry, { t, roles })}
      titleLines={2}
    />
  );
}

/**
 * Settings › Organisation › Activity (decision 1021), the dashboard's audit log on a phone: who
 * changed what, newest first, a page at a time, found by who or what and narrowed to an area. Its
 * sentences are the dashboard's own (`describeAuditEntry`), so both say the same.
 */
export function ActivityScreen(props: ActivityScreenProps) {
  const t = useTranslations('audit');
  const words = useTranslations('auditApp');
  const isFiltered = props.search !== '' || props.category !== null;

  return (
    <PagedList
      emptyIcon="clock"
      failed={props.failed}
      hasMore={props.hasMore}
      isRefreshing={props.isRefreshing}
      keyOf={({ id }) => id}
      onMore={props.onMore}
      onRefresh={props.onRefresh}
      onRetry={props.onRetry}
      render={(entry) => <EntryLine entry={entry} timeZone={props.timeZone} />}
      rows={props.entries}
      summary={props.total === undefined ? undefined : t('count', countArgs(props.total))}
      top={
        <View className="gap-4">
          <ListSearch label={t('search')} onChange={props.onSearch} value={props.search} />
          <Choice
            label={t('filterCategory')}
            onChange={(value) => {
              props.onCategory(value === EVERYTHING ? null : value);
            }}
            options={[
              { value: EVERYTHING, label: t('everything') },
              ...AUDIT_CATEGORIES.map((value) => ({ value, label: t(`category.${value}`) })),
            ]}
            value={props.category ?? EVERYTHING}
          />
        </View>
      }
      words={{
        emptyTitle: t('empty.title'),
        emptyHint: isFiltered ? t('empty.filtered') : t('empty.none'),
        failed: words('failed'),
        retry: words('retry'),
      }}
    />
  );
}
