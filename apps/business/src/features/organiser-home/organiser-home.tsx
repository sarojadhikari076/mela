import type { CurrencyCode } from '@mela/contracts';
import { roleCan } from '@mela/contracts';
import { formatLongDateIn } from '@mela/i18n';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { useIsFocused, useRouter } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { useLocale, useTranslations } from 'use-intl';

import { homeKey } from '../../shared/home-key';
import { LiveLine } from '../../shared/live-line';
import { useActiveOrganisation } from '../../shared/organisations';
import { TabHeader } from '../../shared/tab-header';
import { useIsAppActive, useLive } from '../../shared/use-live';
import { usePull } from '../../shared/use-pull';

import { attentionQuery, comingUpQuery, recentOrdersQuery, salesTrendQuery } from './home-queries';
import { OrganiserHomeScreen } from './organiser-home-screen';
import type { SalesRange } from './sales-panel';

const WEEK = 7;
/** The dashboard's default range (decision 431's panel). */
const DEFAULT_DAYS: SalesRange = 30;

type OrganiserHomeProps = {
  organizationId: string;
  /** The organisation's own zone, which times that belong to no one event are read in (597). */
  timeZone: string;
  notices: ReactNode;
  ways: ReactNode;
};

/**
 * The organiser's Home, read from the API and kept on the phone, followed live while it's on
 * screen and the app is in front, and read again on a pull (doc 23's M5).
 */
export function OrganiserHome({ organizationId, timeZone, notices, ways }: OrganiserHomeProps) {
  const t = useTranslations('organiserHome');
  const language = useLocale();
  const { organisation } = useActiveOrganisation();
  // The figures open the tabs the role has: Money for those who see payouts (decision 1014).
  const can = (subject: 'Order' | 'Issue' | 'PayoutAccount') =>
    organisation !== null && roleCan(organisation.role, 'read', subject);
  const queryClient = useQueryClient();
  const router = useRouter();
  const isFocused = useIsFocused();
  const isActive = useIsAppActive();
  const [days, setDays] = useState<SalesRange>(DEFAULT_DAYS);
  const [currency, setCurrency] = useState<CurrencyCode | undefined>();
  const [now] = useState(Date.now);
  const week = useQuery(salesTrendQuery(organizationId, WEEK, currency));
  // A new range keeps the last one's figures on screen until its own arrive, so nothing blanks.
  const trend = useQuery({
    ...salesTrendQuery(organizationId, days, currency),
    placeholderData: keepPreviousData,
  });
  const recent = useQuery(recentOrdersQuery(organizationId));
  const attention = useQuery(attentionQuery(organizationId));
  const comingUp = useQuery(comingUpQuery(organizationId));
  const live = useLive(organizationId, isFocused && isActive, () => {
    void queryClient.invalidateQueries({ queryKey: homeKey(organizationId) });
  });
  const pull = usePull(() =>
    Promise.all([
      week.refetch(),
      trend.refetch(),
      recent.refetch(),
      attention.refetch(),
      comingUp.refetch(),
    ]),
  );

  return (
    <OrganiserHomeScreen
      attention={attention.data}
      comingUp={comingUp.data}
      days={days}
      failed={trend.isError}
      header={
        <TabHeader
          status={<LiveLine live={live} />}
          subtitle={formatLongDateIn(new Date(now), { timeZone, language })}
          title={t('title')}
        />
      }
      isRefreshing={pull.isRefreshing}
      notices={notices}
      now={now}
      onCurrency={setCurrency}
      onDays={setDays}
      onOpenEvent={(eventId) => {
        router.push({ pathname: '/event/[id]', params: { id: eventId } });
      }}
      onOpenEvents={() => {
        router.navigate('/events');
      }}
      onOpenIssues={
        can('Issue')
          ? () => {
              router.navigate('/issues');
            }
          : undefined
      }
      onOpenMoney={
        can('PayoutAccount')
          ? () => {
              router.navigate('/money');
            }
          : undefined
      }
      onOpenOrder={(orderId) => {
        router.push({ pathname: '/order/[id]', params: { id: orderId } });
      }}
      onOpenOrders={() => {
        router.navigate('/orders');
      }}
      onRefresh={pull.onRefresh}
      onRetry={() => {
        void trend.refetch();
      }}
      recent={recent.data?.items}
      timeZone={timeZone}
      trend={trend.data}
      ways={ways}
      week={week.data}
    />
  );
}
