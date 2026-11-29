import { usePull } from '@mela/native/pull';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useTranslations } from 'use-intl';

import { useGuestActions } from '../../../features/family/guest-actions';
import { GuestsScreen } from '../../../features/family/guests-screen';
import { familyBookingQuery } from '../../../shared/family/family-api';
import { FamilyHeader } from '../../../shared/family/family-header';
import { familyPageGuests, guestsQuery } from '../../../shared/family/guests-calls';
import {
  FamilyLoading,
  FamilyRefused,
  FunctionPage,
  type FunctionPageProps,
} from '../../../shared/family/with-function';

function Guests({ bookingId }: FunctionPageProps) {
  const router = useRouter();
  const t = useTranslations('family.guests');
  const booking = useQuery(familyBookingQuery(bookingId));
  const invites = booking.data?.access.permissions.includes('GUESTS') === true;
  const calls = familyPageGuests(bookingId);
  const guests = useQuery({ ...guestsQuery(calls), enabled: invites });
  const pull = usePull(() => Promise.all([booking.refetch(), guests.refetch()]));
  const actions = useGuestActions({
    calls,
    functionName: booking.data?.familyName ?? '',
    shareText: (link) => t('shareText', { family: booking.data?.familyName ?? '', link }),
  });

  return (
    <FamilyLoading query={booking}>
      {booking.data && invites ? (
        <GuestsScreen
          guests={guests.data}
          header={<FamilyHeader booking={booking.data} eyebrow={t('title')} />}
          isFailing={guests.isError}
          isRefreshing={pull.isRefreshing}
          isSending={actions.isSending}
          onAdd={() => {
            router.push(calls.sheet());
          }}
          onFromContacts={actions.fromContacts}
          onKeep={() => void actions.keep()}
          onOpen={actions.open}
          onRefresh={pull.onRefresh}
          onRetry={() => {
            void guests.refetch();
          }}
          onSend={actions.sendAll}
          onShare={actions.shareInvitation}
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
