import { useQuery } from '@tanstack/react-query';
import { Stack, useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslations } from 'use-intl';

import { doorEventsQuery } from '../../features/door/door-events-query';
import { DoorEventsScreen } from '../../features/door/door-events-screen';
import { useActiveOrganisation } from '../../shared/organisations';

/** The door's list: today's events and functions this account may scan (decision 1005). */
export default function DoorRoute() {
  const t = useTranslations('door');
  const router = useRouter();
  const { organisation } = useActiveOrganisation();
  const events = useQuery({ ...doorEventsQuery(organisation?.id ?? ''), enabled: !!organisation });
  const [isPulling, setIsPulling] = useState(false);

  return (
    <>
      <Stack.Screen options={{ title: t('title') }} />
      <DoorEventsScreen
        events={events.data}
        failed={events.isError}
        isRefreshing={isPulling}
        onOpen={(event) => {
          router.push({ pathname: '/door/[id]', params: { id: event.id } });
        }}
        onRefresh={() => {
          setIsPulling(true);
          void events.refetch().finally(() => {
            setIsPulling(false);
          });
        }}
        onRetry={() => {
          void events.refetch();
        }}
      />
    </>
  );
}
