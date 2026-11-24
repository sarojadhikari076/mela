import { roleCan } from '@mela/contracts';
import { dateInNepal, functionDays, type FunctionRange } from '@mela/i18n';
import { usePull } from '@mela/native/pull';
import { useQuery } from '@tanstack/react-query';
import { openURL } from 'expo-linking';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslations } from 'use-intl';

import { functionsQuery } from '../../features/functions/functions-query';
import { FunctionsScreen } from '../../features/functions/functions-screen';
import { canScan } from '../../shared/door-store';
import { OfflineNotice } from '../../shared/offline-notice';
import { useActiveOrganisation } from '../../shared/organisations';
import { HeaderAction, TabHeader } from '../../shared/tab-header';

/** A venue's functions tab (decision 1000). Hidden for any other organisation. */
export default function FunctionsRoute() {
  const { organisation, isVenue } = useActiveOrganisation();

  if (!organisation || !isVenue) {
    return null;
  }

  return (
    <VenueFunctions
      canOpenBooking={roleCan(organisation.role, 'read', 'Booking')}
      canScan={canScan(organisation.role)}
      key={organisation.id}
      organizationId={organisation.id}
    />
  );
}

type VenueFunctionsProps = { organizationId: string; canScan: boolean; canOpenBooking: boolean };

function VenueFunctions({ organizationId, canScan: scans, canOpenBooking }: VenueFunctionsProps) {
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
              <HeaderAction
                icon="scan"
                isLabelShown
                label={door('open')}
                onPress={() => {
                  router.push('/door');
                }}
              />
            )
          }
          title={t('dayTitle')}
        />
      }
      isRefreshing={pull.isRefreshing}
      notices={<OfflineNotice updatedAt={days.dataUpdatedAt} />}
      onCall={(phone) => {
        void openURL(`tel:${phone}`);
      }}
      onOpenBooking={
        canOpenBooking
          ? (bookingId) => {
              router.push({ pathname: '/booking/[id]', params: { id: bookingId } });
            }
          : undefined
      }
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
