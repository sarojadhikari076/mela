import { DEFAULT_CURRENCY, SUPPORTED_CURRENCIES, type CurrencyCode } from '@mela/contracts';
import { usePull } from '@mela/native/pull';
import { keepPreviousData, useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslations } from 'use-intl';

import { ledgerQuery, statementQuery } from '../features/finance/finance-query';
import { StatementScreen } from '../features/finance/statement-screen';
import { useActiveOrganisation } from '../shared/organisations';
import { useCsvShare } from '../shared/pdf';

const isCurrency = (value: string | undefined): value is CurrencyCode =>
  SUPPORTED_CURRENCIES.some((code) => code === value);

/** The statement behind an organiser's money, in the currency the Money tab was showing. */
export default function StatementRoute() {
  const t = useTranslations('finance.statement');
  const router = useRouter();
  const params = useLocalSearchParams<{ currency?: string }>();
  const { organisation } = useActiveOrganisation();
  const organizationId = organisation?.id ?? '';
  const enabled = organisation !== null;
  const [currency, setCurrency] = useState<CurrencyCode>(
    isCurrency(params.currency) ? params.currency : (organisation?.currency ?? DEFAULT_CURRENCY),
  );
  const ledger = useQuery({ ...ledgerQuery(organizationId), enabled });
  // Another currency keeps the last entries on screen until its own arrive (decision 1015).
  const entries = useInfiniteQuery({
    ...statementQuery(organizationId, currency),
    enabled,
    placeholderData: keepPreviousData,
  });
  const pull = usePull(() => Promise.all([ledger.refetch(), entries.refetch()]));
  const csv = useCsvShare(t('shareFailed'));
  // When the page opened, for what is still held: a render reads no clock.
  const [now] = useState(() => Date.now());
  const share = (what: 'export' | 'door-fees', fileName: string) => {
    void csv.share({
      path: `/v1/organizations/${organizationId}/ledger/${what}?currency=${currency}`,
      folder: 'statements',
      fileName: `${fileName}-${currency}.csv`,
    });
  };

  return (
    <>
      <Stack.Screen options={{ title: t('title') }} />
      <StatementScreen
        currencies={ledger.data?.currencies.map((position) => position.currency) ?? []}
        currency={currency}
        entries={entries.data?.pages.flatMap(({ items }) => items)}
        failed={entries.isError}
        hasMore={entries.hasNextPage}
        isRefreshing={pull.isRefreshing}
        isSharing={csv.isBusy}
        now={now}
        onCurrency={setCurrency}
        onMore={() => {
          if (!entries.isFetchingNextPage) {
            void entries.fetchNextPage();
          }
        }}
        onOpenOrder={(orderId) => {
          router.push({ pathname: '/order/[id]', params: { id: orderId } });
        }}
        onRefresh={pull.onRefresh}
        onRetry={() => {
          void entries.refetch();
        }}
        onShareDoorFees={() => {
          share('door-fees', 'mela-door-fees');
        }}
        onShareStatement={() => {
          share('export', 'mela-statement');
        }}
        timeZone={organisation?.timeZone ?? 'UTC'}
        total={entries.data?.pages[0]}
      />
    </>
  );
}
