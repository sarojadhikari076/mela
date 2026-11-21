import {
  bookingsControllerHold,
  bookingsControllerJoinWaitlist,
  bookingsControllerMove,
} from '@mela/api-client';
import type { CalendarSlot } from '@mela/contracts';
import { Text } from '@mela/native/text';
import { useQuery } from '@tanstack/react-query';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useToast } from 'heroui-native';
import { Alert, View } from 'react-native';
import { useTranslations } from 'use-intl';

import { bookingQuery, venueSetupQuery } from '../features/bookings/bookings-query';
import { CalendarScreen } from '../features/calendar/calendar-screen';
import { useMonthCalendar } from '../features/calendar/use-month-calendar';
import { useActiveOrganisation } from '../shared/organisations';
import { api } from '../shared/session';
import { SheetCancel } from '../shared/sheet-cancel';
import { namesOf, useSlotText } from '../shared/slot-text';
import { useVenueCall } from '../shared/venue-call';

/**
 * Holding a date for a booking, or moving its hold (decision 997): the calendar's month in a page
 * sheet, its days and halls as on the Calendar tab. A free slot is held for the family, a taken one
 * waitlisted, each after a yes, as one tap shouldn't take a hall.
 */
export default function HoldRoute() {
  const t = useTranslations('bookings.booking');
  const router = useRouter();
  const { toast } = useToast();
  const { bookingId } = useLocalSearchParams<{ bookingId: string }>();
  const { organisation } = useActiveOrganisation();
  const organizationId = organisation?.id ?? '';
  const booking = useQuery({
    ...bookingQuery(organizationId, bookingId),
    enabled: organisation !== null,
  });
  const setup = useQuery({ ...venueSetupQuery(organizationId), enabled: organisation !== null });
  const slotText = useSlotText(namesOf(setup.data ?? { halls: [], shifts: [] }));
  const call = useVenueCall(organizationId);
  // A hold being moved opens on its own day.
  const { title, span, ...calendar } = useMonthCalendar(
    organizationId,
    booking.data?.slot ? { selected: booking.data.slot.date } : undefined,
  );
  const isMove = booking.data?.status === 'HELD';
  // A date the family agreed moves by its terms, and is quoted again if its price changes (P1g).
  const isAgreed = booking.data !== undefined && booking.data.advanceMinor !== null;
  const takeSlot = isAgreed ? bookingsControllerMove : bookingsControllerHold;

  function act(date: string, { hallId, shiftId, state }: CalendarSlot) {
    const slot = { hallId, shiftId, date };
    const isFree = state === 'FREE';
    const family = booking.data?.familyName ?? '';

    Alert.alert(slotText(slot), family, [
      { text: t('keep'), style: 'cancel' },
      {
        text: isFree ? t('holdHere') : t('waitHere'),
        onPress: () => {
          void call(() =>
            (isFree ? takeSlot : bookingsControllerJoinWaitlist)({
              client: api,
              path: { orgId: organizationId, bookingId },
              body: slot,
            }),
          ).then((problem) => {
            if (problem !== null) {
              toast.show({ variant: 'danger', label: problem });
              return;
            }

            toast.show({
              variant: 'success',
              label: isFree ? t(isAgreed ? 'movedToast' : 'heldToast') : t('waitlisted'),
            });
            router.back();
          });
        },
      },
    ]);
  }

  return (
    <>
      <Stack.Screen
        options={{ title: t(isAgreed ? 'moveDateTitle' : isMove ? 'moveTitle' : 'holdTitle') }}
      />
      <SheetCancel />
      <CalendarScreen
        {...calendar}
        canWrite
        hasViews={false}
        header={
          <View className="gap-0.5">
            <Text className="text-2xl font-bold text-foreground">{title}</Text>
            {span !== undefined && <Text className="text-sm text-muted">{span}</Text>}
          </View>
        }
        onOpenSlot={act}
      />
    </>
  );
}
