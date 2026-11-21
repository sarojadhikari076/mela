import { useIsOnline } from '@mela/native/device';
import { useQuery } from '@tanstack/react-query';
import { Stack, useLocalSearchParams } from 'expo-router';

import { boxOfficeEventsQuery, takingsQuery } from '../../features/box-office/box-office-query';
import { SellScreen } from '../../features/box-office/sell-screen';
import { useSell } from '../../features/box-office/use-sell';
import { useActiveOrganisation } from '../../shared/organisations';
import { useCurrentSession } from '../../shared/session';

/** Selling at one event, from the list it was chosen from (M4). */
export default function SellRoute() {
  const { id: eventId } = useLocalSearchParams<{ id: string }>();
  const { organisation } = useActiveOrganisation();
  const { account } = useCurrentSession();
  const organizationId = organisation?.id ?? '';
  const enabled = organisation !== null;
  const events = useQuery({ ...boxOfficeEventsQuery(organizationId), enabled });
  const takings = useQuery({ ...takingsQuery(organizationId, eventId), enabled });
  const sell = useSell(organizationId, eventId);
  const isOnline = useIsOnline();
  const event = events.data?.find(({ id }) => id === eventId);

  if (!account || !event) {
    return null;
  }

  return (
    <>
      <Stack.Screen options={{ title: event.name }} />
      <SellScreen
        event={event}
        isOnline={isOnline}
        onSell={sell}
        takings={takings.data}
        userId={account.userId}
      />
    </>
  );
}
