import type { MoneyDue, TakingsView } from '@mela/contracts';
import { TAKINGS_RANGES, type TakingsRange } from '@mela/i18n';
import { Text } from '@mela/native/text';
import { Button, Spinner, Tabs } from 'heroui-native';
import type { ReactNode } from 'react';
import { RefreshControl, View } from 'react-native';
import { useTranslations } from 'use-intl';

import { TabScroll } from '../../shared/tab-scroll';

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
};

/**
 * A venue's takings tab (decision 825; decision 999): what each cashier took today, this week or
 * this month, and what bookings owe in the week ahead, overdue first, each with a reminder.
 */
export function TakingsScreen(props: TakingsScreenProps) {
  const { header, notices, tab, range, takings, due, isRefreshing, onTab, onRange, onRefresh } =
    props;
  const t = useTranslations('money.page');

  return (
    <TabScroll refreshControl={<RefreshControl onRefresh={onRefresh} refreshing={isRefreshing} />}>
      {header}
      {notices}
      <Tabs
        onValueChange={(next) => {
          onTab(next === 'due' ? 'due' : 'takings');
        }}
        value={tab}
      >
        <Tabs.List>
          <Tabs.Indicator />
          <Tabs.Trigger value="takings">
            <Tabs.Label>{t('takings')}</Tabs.Label>
          </Tabs.Trigger>
          <Tabs.Trigger value="due">
            <Tabs.Label>{t('due')}</Tabs.Label>
          </Tabs.Trigger>
        </Tabs.List>
      </Tabs>
      {tab === 'takings' && (
        <Tabs
          onValueChange={(next) => {
            onRange(TAKINGS_RANGES.find((each) => each === next) ?? 'today');
          }}
          value={range}
          variant="secondary"
        >
          <Tabs.List>
            <Tabs.Indicator />
            {TAKINGS_RANGES.map((each) => (
              <Tabs.Trigger key={each} value={each}>
                <Tabs.Label>{t(`range.${each}`)}</Tabs.Label>
              </Tabs.Trigger>
            ))}
          </Tabs.List>
        </Tabs>
      )}
      {tab === 'takings' ? (
        takings ? (
          <TakingsList range={range} takings={takings} />
        ) : (
          <Loading {...props} />
        )
      ) : due ? (
        <MoneyDueList due={due} onOpen={props.onOpen} onRemind={props.onRemind} />
      ) : (
        <Loading {...props} />
      )}
    </TabScroll>
  );
}

function Loading({ failed, onRetry }: Pick<TakingsScreenProps, 'failed' | 'onRetry'>) {
  const t = useTranslations('money.page');

  return failed ? (
    <View className="items-start gap-3">
      <Text className="text-base text-foreground">{t('failed')}</Text>
      <Button onPress={onRetry} variant="secondary">
        {t('retry')}
      </Button>
    </View>
  ) : (
    <Spinner className="mt-12 self-center" />
  );
}
