import type { MoneyDue, TakingsView } from '@mela/contracts';
import { TAKINGS_RANGES, type TakingsRange } from '@mela/i18n';
import { ErrorState } from '@mela/native/ui/empty-state';
import { FilterBar } from '@mela/native/ui/segment';
import { RowsSkeleton, StatsSkeleton } from '@mela/native/ui/skeletons';
import { TabScroll } from '@mela/native/ui/tab-scroll';
import { useThemeColor } from 'heroui-native';
import type { ReactNode } from 'react';
import { RefreshControl, View } from 'react-native';
import { useTranslations } from 'use-intl';

import { Choice } from '../../shared/choice';

import { MoneyDueList } from './money-due-list';
import { TakingsList } from './takings-list';

export type TakingsTab = 'takings' | 'due';

type TakingsScreenProps = {
  header: ReactNode;
  notices?: ReactNode;
  tab: TakingsTab;
  range: TakingsRange;
  /** Undefined while read. */
  takings: TakingsView | undefined;
  due: MoneyDue | undefined;
  failed: boolean;
  isRefreshing: boolean;
  onTab: (tab: TakingsTab) => void;
  onRange: (range: TakingsRange) => void;
  onRefresh: () => void;
  onRetry: () => void;
  onOpen: (bookingId: string) => void;
  onRemind: (booking: MoneyDue['bookings'][number]) => void;
  /** Records money a family brought, from their line; absent for a role that can't. */
  onRecordPayment?: (bookingId: string) => void;
};

/**
 * A venue's takings tab (decisions 825, 999 and 1015): what each cashier took today, this week or
 * this month, and what bookings owe in the week ahead, overdue first, each with a reminder. Before
 * the first answer, the figure and rows to come.
 */
export function TakingsScreen(props: TakingsScreenProps) {
  const { header, notices, tab, range, takings, due, isRefreshing, onTab, onRange, onRefresh } =
    props;
  const t = useTranslations('money.page');
  const accent = useThemeColor('accent');

  return (
    <TabScroll
      refreshControl={
        <RefreshControl
          colors={[accent]}
          onRefresh={onRefresh}
          refreshing={isRefreshing}
          tintColor={accent}
        />
      }
    >
      {header}
      {notices}
      <View className="gap-3">
        <Choice
          label={t('title')}
          onChange={onTab}
          options={[
            { value: 'takings', label: t('takings') },
            { value: 'due', label: t('due') },
          ]}
          value={tab}
        />
        {/* The period as pills under the tab's own choice, a step quieter than it (1015). */}
        {tab === 'takings' && (
          <FilterBar
            label={t('rangeLabel')}
            onChange={onRange}
            options={TAKINGS_RANGES.map((each) => ({ value: each, label: t(`range.${each}`) }))}
            value={range}
          />
        )}
      </View>
      {tab === 'takings' && takings && <TakingsList range={range} takings={takings} />}
      {tab === 'due' && due && (
        <MoneyDueList
          due={due}
          onOpen={props.onOpen}
          onRecordPayment={props.onRecordPayment}
          onRemind={props.onRemind}
        />
      )}
      {(tab === 'takings' ? takings : due) === undefined && <Loading {...props} />}
    </TabScroll>
  );
}

/** Until the tab's answer arrives, its figure and rows in outline; or why it couldn't. */
function Loading({ failed, onRetry }: Pick<TakingsScreenProps, 'failed' | 'onRetry'>) {
  const t = useTranslations('money.page');

  if (failed) {
    return <ErrorState onRetry={onRetry} retry={t('retry')} title={t('failed')} />;
  }

  return (
    <View className="gap-3">
      <StatsSkeleton />
      <RowsSkeleton rows={3} />
    </View>
  );
}
