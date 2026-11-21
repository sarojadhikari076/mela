import type { AttentionList, EventView, OrderSummary, SalesTrend } from '@mela/contracts';
import { Text } from '@mela/native/text';
import { Button, Spinner, useThemeColor } from 'heroui-native';
import type { ReactNode } from 'react';
import { RefreshControl, View } from 'react-native';
import { useTranslations } from 'use-intl';

import { TabScroll } from '../../shared/tab-scroll';
import type { LiveState } from '../../shared/use-live';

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
  timeZone: string;
  now: number;
  live: LiveState;
  onOpenOrder: (orderId: string) => void;
  failed: boolean;
  onRetry: () => void;
  isRefreshing: boolean;
  onRefresh: () => void;
};

type LiveLineProps = { live: LiveState };

/** "Live", or why not: the Home follows sales as they come while it's open. */
function LiveLine({ live }: LiveLineProps) {
  const t = useTranslations('organiserHome.live');

  return (
    <View accessible className="flex-row items-center gap-2">
      <View
        className={
          live === 'live'
            ? 'size-2 rounded-full bg-success'
            : live === 'connecting'
              ? 'size-2 rounded-full bg-warning'
              : 'size-2 rounded-full bg-muted'
        }
      />
      <Text className="text-sm text-muted">{t(live)}</Text>
    </View>
  );
}

/**
 * The organiser's Home (doc 23's M5), the dashboard's on a phone: how sales are going in one
 * sentence, the range's figures and chart, what needs them, what's coming up and the latest
 * orders, followed live while it's open and read again on a pull.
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
      <LiveLine live={props.live} />
      {notices}
      {week && (
        <Text accessibilityRole="header" className="text-xl font-semibold text-foreground">
          {salesSentence(week, t, locale)}
        </Text>
      )}
      {trend ? (
        <SalesPanel
          days={props.days}
          onCurrency={props.onCurrency}
          onDays={props.onDays}
          trend={trend}
        />
      ) : failed ? (
        <View className="gap-3">
          <Text className="text-base text-foreground">{t('failed')}</Text>
          <Button className="self-start" onPress={props.onRetry} variant="secondary">
            {t('retry')}
          </Button>
        </View>
      ) : (
        <Spinner />
      )}
      {attention && <NeedsYou attention={attention} />}
      {props.ways}
      {comingUp && <ComingUp events={comingUp} now={props.now} />}
      {recent && (
        <RecentOrders onOpen={props.onOpenOrder} orders={recent} timeZone={props.timeZone} />
      )}
    </TabScroll>
  );
}
