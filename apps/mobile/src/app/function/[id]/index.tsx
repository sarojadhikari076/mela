import { usePull } from '@mela/native/pull';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { RefreshControl } from 'react-native';

import { FamilyScreen, type FamilyPage } from '../../../features/family/family-screen';
import { familyBookingQuery } from '../../../shared/family/family-api';
import {
  FamilyLoading,
  FunctionPage,
  type FunctionPageProps,
} from '../../../shared/family/with-function';

function Family({ proof, bookingId }: FunctionPageProps) {
  const router = useRouter();
  const booking = useQuery(familyBookingQuery(proof, bookingId));
  const pull = usePull(booking.refetch);
  const open = (page: FamilyPage) => {
    router.push({ pathname: `/function/[id]/${page}`, params: { id: bookingId } });
  };

  return (
    <FamilyLoading query={booking}>
      {booking.data && (
        <FamilyScreen
          booking={booking.data}
          isFailing={booking.isError}
          onInvite={() => {
            router.push({ pathname: '/function/[id]/household', params: { id: bookingId } });
          }}
          onOpen={open}
          refreshControl={
            <RefreshControl onRefresh={pull.onRefresh} refreshing={pull.isRefreshing} />
          }
          updatedAt={booking.dataUpdatedAt}
        />
      )}
    </FamilyLoading>
  );
}

/**
 * A family's function (doc 22's P2a, doc 23's B5), opened from the list, from the venue's link in
 * Viber or WhatsApp, or after a code; kept on the phone, so the page last seen opens offline.
 */
export default function FunctionRoute() {
  return <FunctionPage page={Family} />;
}
