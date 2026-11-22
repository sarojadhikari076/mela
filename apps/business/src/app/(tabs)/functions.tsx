import { dateInNepal, functionDays, type FunctionRange } from '@mela/i18n';
import { Icon } from '@mela/native/ui/icon';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { Button } from 'heroui-native';
import { useState } from 'react';
import { useTranslations } from 'use-intl';

import { functionsQuery } from '../../features/functions/functions-query';
import { FunctionsScreen } from '../../features/functions/functions-screen';
import { canScan } from '../../shared/door-store';
import { OfflineNotice } from '../../shared/offline-notice';
import { useActiveOrganisation } from '../../shared/organisations';
import { TabHeader } from '../../shared/tab-header';
import { usePull } from '../../shared/use-pull';

/** A venue's functions tab (decision 1000). Hidden for any other organisation. */
export default function FunctionsRoute() {
  const { organisation, isVenue } = useActiveOrganisation();

  if (!organisation || !isVenue) {
    return null;
  }

  return (
    <VenueFunctions
      canScan={canScan(organisation.role)}
      key={organisation.id}
      organizationId={organisation.id}
    />
  );
}

type VenueFunctionsProps = { organizationId: string; canScan: boolean };

function VenueFunctions({ organizationId, canScan: scans }: VenueFunctionsProps) {
  const t = useTranslations('functions');
  const door = useTranslations('door');
  const router = useRouter();
  const [today] = useState(() => dateInNepal(new Date()));
  const [range, setRange] = useState<FunctionRange>('week');
  const { from, to } = functionDays(range, today);
  const days = useQuery(functionsQuery(organizationId, from, to));
  const pull = usePull(() => days.refetch());

  return (
    <FunctionsScreen
      days={days.data}
      failed={days.isError}
      header={
        <TabHeader
          action={
            scans && (
              <Button
                onPress={() => {
                  router.push('/door');
                }}
                size="sm"
                variant="secondary"
              >
                <Icon name="scan" size={16} tone="accent-soft-foreground" />
                <Button.Label>{door('open')}</Button.Label>
              </Button>
            )
          }
          title={t('dayTitle')}
        />
      }
      isRefreshing={pull.isRefreshing}
      notices={<OfflineNotice updatedAt={days.dataUpdatedAt} />}
      onOpen={(bookingId) => {
        router.push({ pathname: '/function/[id]', params: { id: bookingId } });
      }}
      onRange={setRange}
      onRefresh={pull.onRefresh}
      onRetry={() => {
        void days.refetch();
      }}
      range={range}
    />
  );
}
