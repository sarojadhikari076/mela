import { roleCan, type OrganizationRole } from '@mela/contracts';
import { Text } from '@mela/native/text';
import { useQuery } from '@tanstack/react-query';
import { Stack, useLocalSearchParams } from 'expo-router';
import { Button, Spinner } from 'heroui-native';
import { useState } from 'react';
import { View } from 'react-native';
import { useTranslations } from 'use-intl';

import { BookingScreen } from '../../features/bookings/booking-screen';
import {
  bookingMoneyQuery,
  bookingQuery,
  venueSetupQuery,
} from '../../features/bookings/bookings-query';
import { hasFamilyPage } from '../../features/bookings/guests-section';
import { useBookingActions } from '../../features/bookings/use-booking-actions';
import { headcountQuery } from '../../features/functions/functions-query';
import { OfflineNotice } from '../../shared/offline-notice';
import { useActiveOrganisation } from '../../shared/organisations';
import { namesOf } from '../../shared/slot-text';

/** Who may change a booking, and who may take money (decision 671). */
function rightsOf(role: OrganizationRole | undefined) {
  return {
    write: role !== undefined && roleCan(role, 'write', 'Booking'),
    take: role !== undefined && roleCan(role, 'write', 'Receipt'),
  };
}

type WaitingProps = { failed: boolean; onRetry: () => void };

/** While the booking is read, or once it couldn't be. */
function Waiting({ failed, onRetry }: WaitingProps) {
  const t = useTranslations('bookings.booking');

  return (
    <View className="flex-1 items-center justify-center gap-3 p-6">
      {failed ? (
        <>
          <Text className="text-base text-foreground">{t('failed')}</Text>
          <Button onPress={onRetry} variant="secondary">
            {t('retry')}
          </Button>
        </>
      ) : (
        <Spinner />
      )}
    </View>
  );
}

/**
 * One family's booking, pushed from the list (decision 997). Kept on the phone, so the booking
 * last opened shows offline with when it was fetched, as M2's exit test asks.
 */
export default function BookingRoute() {
  const { id: bookingId } = useLocalSearchParams<{ id: string }>();
  const { organisation } = useActiveOrganisation();
  const organizationId = organisation?.id ?? '';
  const enabled = organisation !== null;
  const booking = useQuery({ ...bookingQuery(organizationId, bookingId), enabled });
  const setup = useQuery({ ...venueSetupQuery(organizationId), enabled });
  const names = namesOf(setup.data ?? { halls: [], shifts: [] });
  const money = useQuery({ ...bookingMoneyQuery(organizationId, bookingId), enabled });
  const headcount = useQuery({
    ...headcountQuery(organizationId, bookingId),
    enabled: enabled && booking.data !== undefined && hasFamilyPage(booking.data),
  });
  const actions = useBookingActions(organizationId, booking.data, names, organisation?.name ?? '');
  const can = rightsOf(organisation?.role);
  const [isPulling, setIsPulling] = useState(false);

  return (
    <>
      <Stack.Screen options={{ title: '' }} />
      {booking.data ? (
        <BookingScreen
          {...actions}
          booking={booking.data}
          canTake={can.take}
          canWrite={can.write}
          hasTerms={Boolean(setup.data?.terms)}
          headcount={headcount.data}
          money={money.data}
          isRefreshing={isPulling}
          names={names}
          notices={<OfflineNotice updatedAt={booking.dataUpdatedAt} />}
          onRefresh={() => {
            setIsPulling(true);
            void Promise.all([booking.refetch(), money.refetch()]).finally(() => {
              setIsPulling(false);
            });
          }}
        />
      ) : (
        <Waiting
          failed={booking.isError}
          onRetry={() => {
            void booking.refetch();
          }}
        />
      )}
    </>
  );
}
