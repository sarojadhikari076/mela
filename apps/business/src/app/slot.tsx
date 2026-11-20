import { roleCan, slotOf, type Calendar } from '@mela/contracts';
import { useQuery } from '@tanstack/react-query';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useToast } from 'heroui-native';
import { useTranslations } from 'use-intl';

import { calendarQuery } from '../features/calendar/calendar-query';
import { useLogEnquiry } from '../features/calendar/log-enquiry';
import { SlotSheet } from '../features/calendar/slot-sheet';
import { useActiveOrganisation } from '../shared/organisations';
import { SheetCancel } from '../shared/sheet-cancel';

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
  const logEnquiry = useLogEnquiry(organizationId);
  const { slot, title, isPast } = slotIn(calendar.data, { date, hallId, shiftId });

  return (
    <>
      <Stack.Screen options={{ title }} />
      <SheetCancel />
      {organisation && slot && (
        <SlotSheet
          canAct={
            roleCan(organisation.role, 'write', 'Booking') && !isPast && slot.state !== 'COMPLETED'
          }
          date={date}
          onOpenBooking={(bookingId) => {
            router.back();
            router.push({ pathname: '/booking/[id]', params: { id: bookingId } });
          }}
          onSend={async (values) => {
            const isFree = slot.state === 'FREE';
            const problem = await logEnquiry(values, {
              slot: { hallId, shiftId, date },
              then: isFree ? 'HOLD' : 'WAITLIST',
            });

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
