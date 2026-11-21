import { roleCan } from '@mela/contracts';
import { useQuery } from '@tanstack/react-query';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslations } from 'use-intl';

import { allocationsQuery } from '../features/box-office/allocations-query';
import { AllocationsScreen } from '../features/box-office/allocations-screen';
import { takingsQuery } from '../features/box-office/box-office-query';
import { bySeller } from '../features/box-office/holdings';
import { useActiveOrganisation } from '../shared/organisations';
import { usePull } from '../shared/use-pull';

/**
 * An event's box office from the office (doc 23's M5): what each seller holds, changed in a sheet
 * over it, and what every seller has taken.
 */
export default function EventBoxOfficeRoute() {
  const t = useTranslations('allocations');
  const router = useRouter();
  const { eventId } = useLocalSearchParams<{ eventId: string }>();
  const { organisation } = useActiveOrganisation();
  const organizationId = organisation?.id ?? '';
  const enabled = organisation !== null;
  const canAllocate = organisation !== null && roleCan(organisation.role, 'write', 'Allocation');
  const allocations = useQuery({
    ...allocationsQuery(organizationId, eventId),
    enabled: enabled && canAllocate,
  });
  const report = useQuery({ ...takingsQuery(organizationId, eventId), enabled });
  const pull = usePull(() => Promise.all([allocations.refetch(), report.refetch()]));

  return (
    <>
      <Stack.Screen options={{ title: t('pageTitle') }} />
      <AllocationsScreen
        canAllocate={canAllocate}
        failed={report.isError || allocations.isError}
        holdings={allocations.data && bySeller(allocations.data)}
        isRefreshing={pull.isRefreshing}
        onAdd={() => {
          router.push({ pathname: '/event-allocation', params: { eventId } });
        }}
        onRefresh={pull.onRefresh}
        onRetry={() => {
          void report.refetch();
          void allocations.refetch();
        }}
        onSeller={(seller) => {
          router.push({
            pathname: '/event-allocation',
            params: { eventId, userId: seller.userId },
          });
        }}
        report={report.data}
      />
    </>
  );
}
