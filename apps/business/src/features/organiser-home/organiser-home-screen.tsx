import type { AttentionList, EventView, OrderSummary, SalesTrend } from '@mela/contracts';
import { Text } from '@mela/native/text';
import { ErrorState } from '@mela/native/ui/empty-state';
import { RowsSkeleton, StatsSkeleton } from '@mela/native/ui/skeletons';
import { useThemeColor } from 'heroui-native';
import type { ReactNode } from 'react';
import { RefreshControl, View } from 'react-native';
import { useTranslations } from 'use-intl';

import { TabScroll } from '../../shared/tab-scroll';

import { ComingUp, NeedsYou, RecentOrders } from './home-sections';
import { SalesPanel, salesSentence, useReaderLocale, type SalesPanelProps } from './sales-panel';

export type OrganiserHomeScreenProps = Omit<SalesPanelProps, 'trend'> & {
  header: ReactNode;
  /** Offers and notices, such as the app lock's: said once, at the top. */
  notices: ReactNode;
  /** The ways into the door and the box office, under what needs doing. */
  ways?: ReactNode;
  /** This week's, for the sentence; and the range chosen, for the figures and chart. */
  week: SalesTrend | undefined;
  trend: SalesTrend | undefined;
  attention: AttentionList | undefined;
  comingUp: EventView[] | undefined;
  recent: OrderSummary[] | undefined;
  now: number;
  onOpenOrder: (orderId: string) => void;
  onOpenEvent: (eventId: string) => void;
  onOpenEvents: () => void;
  onOpenIssues?: () => void;
  failed: boolean;
  onRetry: () => void;
  isRefreshing: boolean;
  onRefresh: () => void;
};

/**
 * The organiser's Home (doc 23's M5, decision 1015), the dashboard's on a phone, in the order a
 * glance wants it: how sales are going in one sentence, the range's figures and the day-by-day
 * chart, then what needs them, the ways into the door and the box office, what's coming up and the
 * latest orders. Every figure and line opens where its detail lives. Followed live while it's open
 * and read again on a pull; before the first answer, the figures' shapes rather than a spinner.
 */
export function OrganiserHomeScreen(props: OrganiserHomeScreenProps) {
  const t = useTranslations('organiserHome');
  const locale = useReaderLocale();
  const accent = useThemeColor('accent');
  const { header, notices, week, trend, attention, comingUp, recent, failed } = props;

  return (
    <TabScroll
      refreshControl={
        <RefreshControl
          colors={[accent]}
          onRefresh={props.onRefresh}
          refreshing={props.isRefreshing}
          tintColor={accent}
        />
      }
    >
      {header}
      {notices}
      <View className="gap-4">
        {week && (
          <Text
            accessibilityRole="header"
            className="text-xl font-semibold leading-snug text-foreground"
          >
            {salesSentence(week, t, locale)}
          </Text>
        )}
        {trend ? (
          <SalesPanel
            days={props.days}
            onCurrency={props.onCurrency}
            onDays={props.onDays}
            onOpenMoney={props.onOpenMoney}
            onOpenOrders={props.onOpenOrders}
            timeZone={props.timeZone}
            trend={trend}
          />
        ) : failed ? (
          <ErrorState isFramed onRetry={props.onRetry} retry={t('retry')} title={t('failed')} />
        ) : (
          <StatsSkeleton />
        )}
      </View>
      {attention && (
        <NeedsYou
          attention={attention}
          onOpenEvent={props.onOpenEvent}
          onOpenIssues={props.onOpenIssues}
        />
      )}
      {props.ways}
      {comingUp ? (
        <ComingUp
          events={comingUp}
          now={props.now}
          onOpenEvent={props.onOpenEvent}
          onSeeAll={props.onOpenEvents}
        />
      ) : (
        <RowsSkeleton rows={3} />
      )}
      {recent && (
        <RecentOrders
          onOpen={props.onOpenOrder}
          onSeeAll={props.onOpenOrders ?? (() => undefined)}
          orders={recent}
          timeZone={props.timeZone}
        />
      )}
    </TabScroll>
  );
}
