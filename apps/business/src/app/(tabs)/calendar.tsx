import { openingDay, roleCan, saaitDayFor, type Calendar } from '@mela/contracts';
import {
  adMonthSpan,
  bikramSambatMonthDays,
  bikramSambatOfDate,
  bsMonthTitle,
  dateInNepal,
  stepMonth,
} from '@mela/i18n';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { useLocale } from 'use-intl';

import { calendarQuery, type Month } from '../../features/calendar/calendar-query';
import { CalendarScreen, type CalendarChoice } from '../../features/calendar/calendar-screen';
import { OfflineNotice } from '../../shared/offline-notice';
import { useActiveOrganisation } from '../../shared/organisations';
import { TabHeader } from '../../shared/tab-header';

/** The month a day falls in; a day past the converter's table opens Baisakh 2083. */
function monthOf(date: string): Month {
  const day = bikramSambatOfDate(date);

  return { year: day?.year ?? 2083, month: day?.month ?? 1 };
}

/**
 * The day shown under the month: the one chosen if the month has it, else today, the next saait
 * day or the first; with saait days only, a saait day (decision 910).
 */
function dayIn(calendar: Calendar, choice: CalendarChoice): string {
  const day = openingDay(calendar, choice.selected);

  return choice.saaitOnly ? saaitDayFor(calendar, day) : day;
}

/** A venue's calendar tab (decision 996). Hidden for any other organisation. */
export default function CalendarRoute() {
  const { organisation, isVenue } = useActiveOrganisation();

  if (!organisation || !isVenue) {
    return null;
  }

  return (
    <VenueCalendar
      canWrite={roleCan(organisation.role, 'write', 'Booking')}
      // A new organisation starts on its own today, with nothing chosen of the last one's.
      key={organisation.id}
      organizationId={organisation.id}
    />
  );
}

type VenueCalendarProps = { organizationId: string; canWrite: boolean };

function VenueCalendar({ organizationId, canWrite }: VenueCalendarProps) {
  const language = useLocale();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [today] = useState(() => dateInNepal(new Date()));
  const [month, setMonth] = useState(() => monthOf(today));
  const [choice, setChoice] = useState<CalendarChoice>({
    selected: today,
    hall: null,
    view: 'month',
    saaitOnly: false,
  });
  const calendar = useQuery(calendarQuery(organizationId, month));
  const [isPulling, setIsPulling] = useState(false);
  const shown = calendar.data && { ...choice, selected: dayIn(calendar.data, choice) };
  const days = bikramSambatMonthDays(month.year, month.month);
  const first = days[0];
  const last = days.at(-1);

  // The months either side, read ahead, so stepping to one shows it at once.
  useEffect(() => {
    for (const by of [-1, 1] as const) {
      queryClient
        .query(calendarQuery(organizationId, stepMonth(month.year, month.month, by)))
        .catch(() => undefined);
    }
  }, [queryClient, organizationId, month]);

  return (
    <CalendarScreen
      calendar={calendar.data}
      canWrite={canWrite}
      choice={shown ?? choice}
      failed={calendar.isError}
      header={
        <TabHeader
          subtitle={first && last ? adMonthSpan(first, last, language) : undefined}
          title={bsMonthTitle(month.year, month.month, language)}
        />
      }
      isRefreshing={isPulling}
      notices={<OfflineNotice updatedAt={calendar.dataUpdatedAt} />}
      onChoose={(next) => {
        // What was shown stays chosen, so turning saait days off keeps the day it moved to.
        setChoice((before) => ({ ...before, ...(shown && { selected: shown.selected }), ...next }));
      }}
      onOpenSlot={(date, slot) => {
        router.push({
          pathname: '/slot',
          params: {
            date,
            hallId: slot.hallId,
            shiftId: slot.shiftId,
            year: String(month.year),
            month: String(month.month),
          },
        });
      }}
      onRefresh={() => {
        setIsPulling(true);
        void calendar.refetch().finally(() => {
          setIsPulling(false);
        });
      }}
      onRetry={() => {
        void calendar.refetch();
      }}
      onStep={(by) => {
        setMonth(stepMonth(month.year, month.month, by));
      }}
      onToday={() => {
        setMonth(monthOf(today));
        setChoice((before) => ({ ...before, selected: today }));
      }}
    />
  );
}
