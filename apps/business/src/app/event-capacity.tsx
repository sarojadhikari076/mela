import { useQuery } from '@tanstack/react-query';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslations } from 'use-intl';

import { PoolsScreen } from '../features/event-setup/pools-screen';
import { poolsQuery } from '../features/event-setup/setup-queries';
import { useActiveOrganisation } from '../shared/organisations';

/** An event › Shared capacity (decision 1023). */
export default function EventCapacityRoute() {
  const t = useTranslations('capacity');
  const router = useRouter();
  const { eventId } = useLocalSearchParams<{ eventId: string }>();
  const { organisation } = useActiveOrganisation();
  const pools = useQuery({
    ...poolsQuery(organisation?.id ?? '', eventId),
    enabled: organisation !== null,
  });

  return (
    <>
      <Stack.Screen options={{ title: t('title') }} />
      <PoolsScreen
        failed={pools.isError}
        onAdd={() => {
          router.push({ pathname: '/event-pool', params: { eventId } });
        }}
        onOpen={({ id }) => {
          router.push({ pathname: '/event-pool', params: { eventId, id } });
        }}
        onRetry={() => {
          void pools.refetch();
        }}
        pools={pools.data}
      />
    </>
  );
}
