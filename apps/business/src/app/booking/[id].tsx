import { roleCan } from '@mela/contracts';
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
import { useBookingActions } from '../../features/bookings/use-booking-actions';
import { OfflineNotice } from '../../shared/offline-notice';
import { useActiveOrganisation } from '../../shared/organisations';
import { namesOf } from '../../shared/slot-text';

/**
 * One family's booking, pushed from the list (decision 997). Kept on the phone, so the booking
 * last opened shows offline with when it was fetched, as M2's exit test asks.
 */
export default function BookingRoute() {
  const t = useTranslations('bookings.booking');
  const { id: bookingId } = useLocalSearchParams<{ id: string }>();
  const { organisation } = useActiveOrganisation();
  const organizationId = organisation?.id ?? '';
  const enabled = organisation !== null;
  const booking = useQuery({ ...bookingQuery(organizationId, bookingId), enabled });
  const setup = useQuery({ ...venueSetupQuery(organizationId), enabled });
  const names = namesOf(setup.data ?? { halls: [], shifts: [] });
  const money = useQuery({ ...bookingMoneyQuery(organizationId, bookingId), enabled });
  const actions = useBookingActions(organizationId, booking.data, names);
  const role = organisation?.role;
  const [isPulling, setIsPulling] = useState(false);

  return (
    <>
      <Stack.Screen options={{ title: '' }} />
      {booking.data ? (
        <BookingScreen
          {...actions}
          booking={booking.data}
          canTake={role !== undefined && roleCan(role, 'write', 'Receipt')}
          canWrite={role !== undefined && roleCan(role, 'write', 'Booking')}
          hasTerms={setup.data?.terms !== null && setup.data?.terms !== undefined}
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
        <View className="flex-1 items-center justify-center gap-3 p-6">
          {booking.isError ? (
            <>
              <Text className="text-base text-foreground">{t('failed')}</Text>
              <Button onPress={() => void booking.refetch()} variant="secondary">
                {t('retry')}
              </Button>
            </>
          ) : (
            <Spinner />
          )}
        </View>
      )}
    </>
  );
}
