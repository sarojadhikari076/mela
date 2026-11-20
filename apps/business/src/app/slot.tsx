import { roleCan, slotOf, type Calendar } from '@mela/contracts';
import { useQuery } from '@tanstack/react-query';
import { openURL } from 'expo-linking';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useToast } from 'heroui-native';
import { useTranslations } from 'use-intl';

import { calendarQuery } from '../features/calendar/calendar-query';
import { useLogAtSlot } from '../features/calendar/log-at-slot';
import { SlotSheet } from '../features/calendar/slot-sheet';
import { DASHBOARD_URL } from '../lib/config';
import { useActiveOrganisation } from '../shared/organisations';

type SlotParams = { date: string; hallId: string; shiftId: string; year: string; month: string };

/** The slot asked for in the month read, its "Hall · Shift" title, and whether its day is past. */
function slotIn(
  calendar: Calendar | undefined,
  { date, hallId, shiftId }: Omit<SlotParams, 'year' | 'month'>,
) {
  const day = calendar?.days.find((each) => each.date === date);
  const hall = calendar?.halls.find(({ id }) => id === hallId)?.name;
  const shift = calendar?.shifts.find(({ id }) => id === shiftId)?.name;

  return {
    slot: day && slotOf(day, hallId, shiftId),
    title: [hall, shift].filter(Boolean).join(' · '),
    isPast: calendar !== undefined && date < calendar.today,
  };
}

/**
 * One hall's shift on one day, over the calendar (decision 996): a page sheet with its own bar, as
 * iOS's Calendar opens a new event, so the keyboard has the room the family's details need. It
 * reads the month the calendar already holds.
 */
export default function SlotRoute() {
  const t = useTranslations('slot');
  const router = useRouter();
  const { toast } = useToast();
  const { date, hallId, shiftId, year, month } = useLocalSearchParams<SlotParams>();
  const { organisation } = useActiveOrganisation();
  const organizationId = organisation?.id ?? '';
  const calendar = useQuery({
    ...calendarQuery(organizationId, { year: Number(year), month: Number(month) }),
    enabled: organisation !== null,
  });
  const logAtSlot = useLogAtSlot(organizationId);
  const { slot, title, isPast } = slotIn(calendar.data, { date, hallId, shiftId });

  return (
    <>
      <Stack.Screen options={{ title }} />
      {/* A native bar button, as iOS draws Cancel on its own sheets. */}
      <Stack.Toolbar placement="left">
        <Stack.Toolbar.Button
          onPress={() => {
            router.back();
          }}
        >
          {t('cancel')}
        </Stack.Toolbar.Button>
      </Stack.Toolbar>
      {organisation && slot && (
        <SlotSheet
          canAct={
            roleCan(organisation.role, 'write', 'Booking') && !isPast && slot.state !== 'COMPLETED'
          }
          date={date}
          onOpenBooking={(bookingId) => {
            // The booking's own screen comes with M2's bookings; until then, the dashboard's page.
            void openURL(`${DASHBOARD_URL}/venue/bookings/${bookingId}`);
          }}
          onSend={async (values) => {
            const isFree = slot.state === 'FREE';
            const problem = await logAtSlot(
              { hallId, shiftId, date },
              isFree ? 'HOLD' : 'WAITLIST',
              values,
            );

            if (problem === null) {
              toast.show({
                variant: 'success',
                label: t(isFree ? 'held' : 'waitlisted', { family: values.familyName.trim() }),
              });
              router.back();
            }

            return problem;
          }}
          slot={slot}
        />
      )}
    </>
  );
}
