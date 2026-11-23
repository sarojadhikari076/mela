import { usePull } from '@mela/native/pull';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useTranslations } from 'use-intl';

import { useGuestActions } from '../../../features/family/guest-actions';
import { GuestsScreen } from '../../../features/family/guests-screen';
import { familyBookingQuery, familyGuestsQuery } from '../../../shared/family/family-api';
import {
  FamilyLoading,
  FamilyRefused,
  FunctionPage,
  type FunctionPageProps,
} from '../../../shared/family/with-function';

function Guests({ proof, bookingId }: FunctionPageProps) {
  const router = useRouter();
  const t = useTranslations('family.guests');
  const booking = useQuery(familyBookingQuery(proof, bookingId));
  const guests = useQuery({
    ...familyGuestsQuery(proof, bookingId),
    enabled: booking.data?.access.permissions.includes('GUESTS') === true,
  });
  const pull = usePull(() => Promise.all([booking.refetch(), guests.refetch()]));
  const actions = useGuestActions({
    proof,
    bookingId,
    familyName: booking.data?.familyName ?? '',
  });

  return (
    <FamilyLoading query={booking}>
      {booking.data?.access.permissions.includes('GUESTS') ? (
        <GuestsScreen
          booking={booking.data}
          guests={guests.data}
          isFailing={guests.isError}
          isRefreshing={pull.isRefreshing}
          onAdd={() => {
            router.push({ pathname: '/function/[id]/household', params: { id: bookingId } });
          }}
          onOpen={actions.open}
          onRefresh={pull.onRefresh}
          onRetry={() => {
            void guests.refetch();
          }}
        />
      ) : (
        <FamilyRefused hint={t('notAllowedHint')} title={t('notAllowed')} />
      )}
    </FamilyLoading>
  );
}

/** A function's households, for the host and a delegate with `GUESTS` (doc 22's P2b). */
export default function FunctionGuestsRoute() {
  return <FunctionPage page={Guests} />;
}
