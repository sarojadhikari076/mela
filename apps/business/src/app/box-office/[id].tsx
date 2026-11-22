import { useIsOnline } from '@mela/native/device';
import { BELOW_HEADER, Screen } from '@mela/native/screen';
import { EmptyState, ErrorState } from '@mela/native/ui/empty-state';
import { RowsSkeleton } from '@mela/native/ui/skeletons';
import { useQuery } from '@tanstack/react-query';
import { Stack, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';
import { useTranslations } from 'use-intl';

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

  if (!account) {
    return null;
  }

  if (!event) {
    return (
      <Opening
        onRetry={() => {
          void events.refetch();
        }}
        state={events.isError ? 'failed' : events.data ? 'missing' : 'loading'}
      />
    );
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

type OpeningProps = { state: 'loading' | 'failed' | 'missing'; onRetry: () => void };

/**
 * Until the event's tickets arrive: the sale's own shape, its tickets and its payment; or why
 * they couldn't be read, with the way to try again; or that there's nothing here to sell.
 */
function Opening({ state, onRetry }: OpeningProps) {
  const t = useTranslations('boxOffice');

  return (
    <Screen edges={BELOW_HEADER}>
      <View className="gap-7 px-5 pt-4">
        {state === 'failed' && (
          <ErrorState isFramed onRetry={onRetry} retry={t('retry')} title={t('failed')} />
        )}
        {state === 'missing' && (
          <EmptyState description={t('emptyBody')} icon="boxOffice" isFramed title={t('empty')} />
        )}
        {state === 'loading' && (
          <>
            <RowsSkeleton rows={3} />
            <RowsSkeleton hasLeading={false} rows={1} />
          </>
        )}
      </View>
    </Screen>
  );
}
