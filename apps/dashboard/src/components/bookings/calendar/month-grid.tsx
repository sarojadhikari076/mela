'use client';

import type { Calendar, CalendarDay } from '@mela/contracts';
import { inNepaliDigits } from '@mela/i18n';

import { adDate, bsMonthTitle, weekdayName } from '../../../lib/booking-format';
import {
  freeHalls,
  MAX_HALL_ROWS,
  shortHallNames,
  slotOf,
  surnameOf,
  weeksOf,
} from '../../../lib/venue-calendar';

import { SaaitTag } from './saait-tag';
import { SlotMark } from './slot-mark';
import { useCalendarWords } from './use-calendar-words';
import { useRovingGrid } from './use-roving-grid';

export type MonthGridProps = {
  calendar: Calendar;
  halls: Calendar['halls'];
  saaitOnly: boolean;
  /** The day the keyboard starts on. */
  focusDay: string;
  onOpenDay: (date: string) => void;
};

const WEEK = [0, 1, 2, 3, 4, 5, 6] as const;

/**
 * The month as a palace reads a wall calendar (decision 820): seven columns from Sunday, a cell a
 * day, and in each a row a hall with a mark a shift, so a saait day still open stands out from
 * across the room. One hall chosen, the rows become its shifts, named, with whose each is. A day
 * opens its Day sheet; arrow keys move between days.
 */
export function MonthGrid({ calendar, halls, saaitOnly, focusDay, onOpenDay }: MonthGridProps) {
  const { language, dayLabel } = useCalendarWords(calendar, halls);
  const weeks = weeksOf(calendar.days);
  const { ref, active, onKeyDown } = useRovingGrid({
    rows: weeks.map((week) => week.map((day) => day?.date ?? null)),
    initial: focusDay,
    wraps: true,
  });

  return (
    <div
      ref={ref}
      aria-label={bsMonthTitle(calendar.year, calendar.month, language)}
      className="flex flex-col gap-px overflow-hidden rounded-lg border border-separator bg-separator"
      role="grid"
      onKeyDown={onKeyDown}
    >
      <div className="grid grid-cols-7 gap-px" role="row">
        {WEEK.map((index) => (
          <div
            key={index}
            className="bg-surface px-2 py-1.5 text-xs font-medium text-muted"
            role="columnheader"
          >
            {weekdayName(index, language)}
          </div>
        ))}
      </div>
      {weeks.map((week, row) => (
        <div key={row} className="grid grid-cols-7 gap-px" role="row">
          {week.map((day, column) =>
            day ? (
              <div key={day.date} className="flex bg-surface" role="gridcell">
                <DayCell
                  calendar={calendar}
                  day={day}
                  halls={halls}
                  isDimmed={saaitOnly && day.saait.length === 0}
                  label={dayLabel(day)}
                  tabIndex={day.date === active ? 0 : -1}
                  onOpen={() => {
                    onOpenDay(day.date);
                  }}
                />
              </div>
            ) : (
              <div key={`gap-${String(column)}`} className="bg-surface/60" role="gridcell" />
            ),
          )}
        </div>
      ))}
    </div>
  );
}

type DayCellProps = {
  calendar: Calendar;
  day: CalendarDay;
  halls: Calendar['halls'];
  isDimmed: boolean;
  label: string;
  tabIndex: 0 | -1;
  onOpen: () => void;
};

/**
 * A cell is its own container, so a narrow one (a 1024 laptop with the sidebar open) writes the AD
 * day as a number, with the month only on its first, and each hall by its distinct word. Written
 * out in full, because Tailwind only emits the classes it finds in the source.
 */
const NARROW_ONLY = '@min-[8rem]/day:hidden';
const WIDE_ONLY = 'hidden @min-[8rem]/day:inline';

function DayCell({ calendar, day, halls, isDimmed, label, tabIndex, onOpen }: DayCellProps) {
  const { language, t } = useCalendarWords(calendar, halls);
  const isToday = day.date === calendar.today;
  const isPast = day.date < calendar.today;
  const fade = isDimmed ? 'opacity-30' : isPast ? 'opacity-40' : '';
  const adFull = adDate(day.date, language);
  const adDay = Number(day.date.slice(8));
  const adShort =
    adDay === 1 || day.day === 1
      ? adFull
      : language === 'ne'
        ? inNepaliDigits(adDay)
        : String(adDay);

  return (
    <button
      aria-label={label}
      className={`@container/day flex min-h-24 w-full min-w-0 flex-col gap-1.5 p-2 text-start transition-colors hover:bg-default/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus ${isToday ? 'ring-2 ring-accent ring-inset' : ''}`}
      data-key={day.date}
      tabIndex={tabIndex}
      type="button"
      onClick={onOpen}
    >
      <span aria-hidden className={`flex w-full min-w-0 items-baseline gap-1.5 ${fade}`}>
        <span className="text-lg leading-none font-semibold tabular-nums">
          {language === 'ne' ? inNepaliDigits(day.day) : day.day}
        </span>
        <span className="min-w-0 truncate text-xs text-muted">
          <span className={NARROW_ONLY}>{adShort}</span>
          <span className={WIDE_ONLY}>{adFull}</span>
        </span>
        {day.saait.length > 0 && <SaaitTag className="ms-auto">{t('calendar.saaitTag')}</SaaitTag>}
      </span>
      <CellRows calendar={calendar} day={day} fade={fade} halls={halls} />
    </button>
  );
}

type CellRowsProps = {
  calendar: Calendar;
  day: CalendarDay;
  halls: Calendar['halls'];
  fade: string;
};

/** A row a hall, or with one hall chosen a row a shift, or past four halls a count a shift. */
function CellRows({ calendar, day, halls, fade }: CellRowsProps) {
  const { t } = useCalendarWords(calendar, halls);
  const list = `flex w-full min-w-0 flex-col gap-1 text-xs ${fade}`;
  const [only] = halls;

  if (halls.length === 1 && only) {
    return (
      <span aria-hidden className={list}>
        {calendar.shifts.map((shift) => {
          const slot = slotOf(day, only.id, shift.id);

          return (
            <span key={shift.id} className="flex h-4 min-w-0 items-center gap-1.5">
              <SlotMark state={slot?.state ?? 'FREE'} />
              <span className="min-w-0 truncate">
                {shift.name}
                {slot?.familyName && slot.state !== 'FREE' && (
                  <span className="text-muted"> · {surnameOf(slot.familyName)}</span>
                )}
              </span>
            </span>
          );
        })}
      </span>
    );
  }

  if (halls.length > MAX_HALL_ROWS) {
    const ids = halls.map(({ id }) => id);

    return (
      <span aria-hidden className={list}>
        {calendar.shifts.map((shift) => (
          <span key={shift.id} className="flex h-4 min-w-0 items-center gap-1.5">
            <span className="min-w-0 truncate">{shift.name}</span>
            <span className="ms-auto shrink-0 text-muted tabular-nums">
              {t('calendar.freeOf', {
                free: freeHalls(day, ids, shift.id),
                total: ids.length,
              })}
            </span>
          </span>
        ))}
      </span>
    );
  }

  const short = shortHallNames(halls);

  return (
    <span aria-hidden className={list}>
      {halls.map((hall) => (
        <span key={hall.id} className="flex h-4 min-w-0 items-center gap-1.5">
          <span className="min-w-0 flex-1 truncate text-muted">
            <span className={NARROW_ONLY}>{short.get(hall.id) ?? hall.name}</span>
            <span className={WIDE_ONLY}>{hall.name}</span>
          </span>
          <span className="flex shrink-0 gap-0.5">
            {calendar.shifts.map((shift) => (
              <SlotMark key={shift.id} state={slotOf(day, hall.id, shift.id)?.state ?? 'FREE'} />
            ))}
          </span>
        </span>
      ))}
    </span>
  );
}
