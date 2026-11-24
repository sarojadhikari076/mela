import {
  fromDate,
  now,
  parseAbsolute,
  toCalendarDate,
  toZoned,
  CalendarDateTime,
  type ZonedDateTime,
} from '@internationalized/date';
import { bsDate, formatLongDateIn, formatTimeIn, NEPAL_TIME_ZONE } from '@mela/i18n';
import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { useLocale, useTranslations } from 'use-intl';

/*
 * What `DateTimeField` and its sheet work from (decision 1080): an instant on a given zone's clock
 * as `@internationalized/date` keeps it, where an empty field opens, a day chosen on the calendar
 * keeping its time, and the words the pills say.
 */

export type Pane = 'date' | 'time';

/**
 * A week ahead at six in the evening on the zone's clock, when most events start, where a field
 * with nothing in it opens. On the phone's clock it would land on whatever hour that is in
 * Kathmandu, a quarter to nine in the morning from London.
 */
export function aWeekAhead(timeZone: string): ZonedDateTime {
  return now(timeZone).add({ weeks: 1 }).set({ hour: 18, minute: 0, second: 0, millisecond: 0 });
}

/** The instant in the zone, or null for none: an empty or unreadable one too. */
export function zonedOf(value: string | null, timeZone: string): ZonedDateTime | null {
  if (!value) {
    return null;
  }

  try {
    return parseAbsolute(new Date(value).toISOString(), timeZone);
  } catch {
    return null;
  }
}

/** The day chosen on the calendar, keeping the time already set. */
export function onDay(draft: ZonedDateTime, day: string, timeZone: string): ZonedDateTime {
  const [year = 0, month = 1, date = 1] = day.split('-').map(Number);

  return toZoned(new CalendarDateTime(year, month, date, draft.hour, draft.minute), timeZone);
}

export type Words = { date: string; time: string; line: string | null };

/** "Sat, 12 Dec 2026" and "18:00", and a palace's BS day with Nepal's clock under them. */
export function useWords(zoned: ZonedDateTime | null, timeZone: string): Words | null {
  const t = useTranslations('picker');
  const language = useLocale();

  if (zoned === null) {
    return null;
  }

  const instant = zoned.toDate();
  const isNepal = timeZone === NEPAL_TIME_ZONE;

  return {
    date: formatLongDateIn(instant, { timeZone, language }),
    time: formatTimeIn(instant, { timeZone, language }),
    line: isNepal
      ? `${bsDate(toCalendarDate(zoned).toString(), language)} · ${t('nepalTime')}`
      : null,
  };
}

/** Android has no time wheel in a sheet: the system's own dialog, on the zone's clock. */
export function pickTimeOnAndroid(
  from: ZonedDateTime,
  timeZone: string,
  keep: (next: ZonedDateTime) => void,
): void {
  DateTimePickerAndroid.open({
    value: from.toDate(),
    mode: 'time',
    is24Hour: true,
    timeZoneName: timeZone,
    onValueChange: (_, time) => {
      const at = fromDate(time, timeZone);

      keep(from.set({ hour: at.hour, minute: at.minute }));
    },
  });
}

/** The time a wheel landed on, on the draft's own day. */
export function atTime(draft: ZonedDateTime, time: Date, timeZone: string): ZonedDateTime {
  const at = fromDate(time, timeZone);

  return draft.set({ hour: at.hour, minute: at.minute });
}
