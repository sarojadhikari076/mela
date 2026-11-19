'use client';

import { languageOf, type Calendar, type CalendarDay, type SlotState } from '@mela/contracts';
import { useLocale, useTranslations } from 'next-intl';

import { adDay, bsDate } from '../../../lib/booking-format';
import { slotOf } from '../../../lib/venue-calendar';
import { SLOT_WORDS } from '../slot-styles';

/**
 * What the calendar says of a day and a slot, in the account's language. A month cell is drawn,
 * so its accessible name carries what the drawing shows: the day, whether it is a saait day, each
 * slot someone has, and how many are free (decision 821).
 */
export function useCalendarWords(calendar: Calendar, halls: Calendar['halls']) {
  const t = useTranslations('bookings');
  const language = languageOf(useLocale());
  const stateWord = (state: SlotState) => t(`calendar.${SLOT_WORDS[state]}`);
  const shiftName = (id: string) => calendar.shifts.find((shift) => shift.id === id)?.name ?? '';

  /** "10 Mangsir 2083 · Thu 26 Nov", the Day sheet's title and the phone's day heading. */
  const dayTitle = (date: string) => `${bsDate(date, language)} · ${adDay(date, language)}`;

  function dayLabel(day: CalendarDay): string {
    const busy: string[] = [];
    let free = 0;

    for (const hall of halls) {
      for (const shift of calendar.shifts) {
        const slot = slotOf(day, hall.id, shift.id);

        if (!slot) {
          continue;
        }

        if (slot.state === 'FREE') {
          free += 1;
        } else {
          busy.push(
            t('calendar.busySlot', {
              hall: hall.name,
              shift: shift.name,
              state: stateWord(slot.state),
            }),
          );
        }
      }
    }

    return [
      dayTitle(day.date),
      day.saait.length > 0 ? t('calendar.saaitDay') : null,
      ...busy,
      t('calendar.freeCount', { count: free }),
    ]
      .filter(Boolean)
      .join(', ');
  }

  return { t, language, stateWord, shiftName, dayTitle, dayLabel };
}
