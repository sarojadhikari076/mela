import { dateInNepal, functionDays, type FunctionRange } from '@mela/i18n';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslations } from 'use-intl';

import { functionsQuery } from '../../features/functions/functions-query';
import { FunctionsScreen } from '../../features/functions/functions-screen';
import { OfflineNotice } from '../../shared/offline-notice';
import { useActiveOrganisation } from '../../shared/organisations';
import { TabHeader } from '../../shared/tab-header';

/** A venue's functions tab (decision 1000). Hidden for any other organisation. */
export default function FunctionsRoute() {
  const { organisation, isVenue } = useActiveOrganisation();

  if (!organisation || !isVenue) {
    return null;
  }

  return <VenueFunctions key={organisation.id} organizationId={organisation.id} />;
}

type VenueFunctionsProps = { organizationId: string };

function VenueFunctions({ organizationId }: VenueFunctionsProps) {
  const t = useTranslations('functions');
  const router = useRouter();
  const [today] = useState(() => dateInNepal(new Date()));
  const [range, setRange] = useState<FunctionRange>('week');
  const [isPulling, setIsPulling] = useState(false);
  const { from, to } = functionDays(range, today);
  const days = useQuery(functionsQuery(organizationId, from, to));

  return (
    <FunctionsScreen
      days={days.data}
      failed={days.isError}
      header={<TabHeader title={t('dayTitle')} />}
      isRefreshing={isPulling}
      notices={<OfflineNotice updatedAt={days.dataUpdatedAt} />}
      onOpen={(bookingId) => {
        router.push({ pathname: '/function/[id]', params: { id: bookingId } });
      }}
      onRange={setRange}
      onRefresh={() => {
        setIsPulling(true);
        void days.refetch().finally(() => {
          setIsPulling(false);
        });
      }}
      onRetry={() => {
        void days.refetch();
      }}
      range={range}
    />
  );
}
