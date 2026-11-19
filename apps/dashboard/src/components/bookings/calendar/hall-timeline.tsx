'use client';

import { Tooltip } from '@heroui/react';
import type { Calendar } from '@mela/contracts';
import { inNepaliDigits } from '@mela/i18n';

import { bsDate } from '../../../lib/booking-format';
import { slotOf } from '../../../lib/venue-calendar';

import { SlotMark } from './slot-mark';
import { useCalendarWords } from './use-calendar-words';
import { useRovingGrid } from './use-roving-grid';

export type HallTimelineProps = {
  calendar: Calendar;
  halls: Calendar['halls'];
  saaitOnly: boolean;
  focusDay: string;
  onOpenDay: (date: string) => void;
};

type Hall = Calendar['halls'][number];
type Shift = Calendar['shifts'][number];

const cellKey = (date: string, hallId: string, shiftId: string) => `${date}|${hallId}|${shiftId}`;
const dateOfKey = (key: string) => key.split('|')[0] ?? '';
const tint = (saait: readonly string[]) => (saait.length > 0 ? 'bg-warning-soft/40' : '');

/**
 * Every hall and shift against every day of the month (decision 820), the view Tripleseat calls
 * Room and Planning Pod a timeline: "which saait dates are open in Grand Hall" in one look. The
 * hall column stays put while the days scroll inside the panel, never the page.
 */
export function HallTimeline({
  calendar,
  halls,
  saaitOnly,
  focusDay,
  onOpenDay,
}: HallTimelineProps) {
  const { t, language } = useCalendarWords(calendar, halls);
  const rows = halls.flatMap((hall) => calendar.shifts.map((shift) => ({ hall, shift })));
  const [firstRow] = rows;
  const { ref, active, onKeyDown } = useRovingGrid({
    rows: rows.map(({ hall, shift }) =>
      calendar.days.map(({ date }) => cellKey(date, hall.id, shift.id)),
    ),
    initial: firstRow ? cellKey(focusDay, firstRow.hall.id, firstRow.shift.id) : '',
    wraps: false,
    onOpen: (key) => {
      onOpenDay(dateOfKey(key));
    },
  });

  return (
    <div className="overflow-x-auto rounded-lg border border-separator bg-surface">
      <div
        ref={ref}
        aria-label={t('calendar.halls')}
        className="w-max min-w-full"
        role="grid"
        onKeyDown={onKeyDown}
      >
        <div className="flex border-b border-separator" role="row">
          <div className="sticky start-0 z-10 w-40 shrink-0 bg-surface" role="columnheader" />
          {calendar.days.map(({ date, day, saait }) => (
            <div
              key={date}
              aria-label={bsDate(date, language)}
              className={`flex min-w-8 flex-1 flex-col items-center gap-0.5 py-1.5 text-xs tabular-nums ${tint(saait)} ${date === calendar.today ? 'font-semibold text-foreground' : 'text-muted'}`}
              role="columnheader"
            >
              <span aria-hidden>{language === 'ne' ? inNepaliDigits(day) : day}</span>
              {saait.length > 0 && (
                <span
                  aria-hidden
                  className="text-[0.625rem] leading-none font-semibold text-warning-soft-foreground"
                >
                  {t('calendar.saaitTag').slice(0, 1)}
                </span>
              )}
            </div>
          ))}
        </div>
        {rows.map(({ hall, shift }, index) => (
          <TimelineRow
            key={`${hall.id}|${shift.id}`}
            active={active}
            calendar={calendar}
            hall={hall}
            halls={halls}
            isFirstShift={calendar.shifts[0]?.id === shift.id}
            isFirstRow={index === 0}
            saaitOnly={saaitOnly}
            shift={shift}
            onOpenDay={onOpenDay}
          />
        ))}
      </div>
    </div>
  );
}

type TimelineRowProps = {
  calendar: Calendar;
  halls: Calendar['halls'];
  hall: Hall;
  shift: Shift;
  isFirstShift: boolean;
  isFirstRow: boolean;
  saaitOnly: boolean;
  active: string;
  onOpenDay: (date: string) => void;
};

/** One hall's shift across the month: its name held at the start, a mark a day. */
function TimelineRow({
  calendar,
  halls,
  hall,
  shift,
  isFirstShift,
  isFirstRow,
  saaitOnly,
  active,
  onOpenDay,
}: TimelineRowProps) {
  const { t, language, stateWord } = useCalendarWords(calendar, halls);
  const fade = (date: string, saait: readonly string[]) =>
    saaitOnly && saait.length === 0 ? 'opacity-30' : date < calendar.today ? 'opacity-40' : '';

  return (
    <div
      className={`flex ${isFirstShift && !isFirstRow ? 'border-t border-separator' : ''}`}
      role="row"
    >
      <div
        className="sticky start-0 z-10 flex h-8 w-40 shrink-0 items-center gap-2 bg-surface px-3 text-xs"
        role="rowheader"
      >
        <span className={`min-w-0 flex-1 truncate font-medium ${isFirstShift ? '' : 'sr-only'}`}>
          {hall.name}
        </span>
        <span className="shrink-0 text-muted">{shift.name}</span>
      </div>
      {calendar.days.map((day) => {
        const slot = slotOf(day, hall.id, shift.id);
        const state = slot?.state ?? 'FREE';
        const key = cellKey(day.date, hall.id, shift.id);
        const says =
          slot?.familyName && state !== 'FREE'
            ? `${slot.familyName} · ${stateWord(state)}`
            : stateWord(state);

        return (
          <div
            key={day.date}
            className={`grid h-8 min-w-8 flex-1 place-items-center ${tint(day.saait)}`}
            role="gridcell"
          >
            <Tooltip closeDelay={0} delay={300}>
              <Tooltip.Trigger
                aria-label={t('calendar.slotLabel', {
                  day: bsDate(day.date, language),
                  hall: hall.name,
                  shift: shift.name,
                  state: says,
                })}
                className={`grid size-7 cursor-pointer place-items-center rounded-sm hover:bg-default focus-visible:outline-2 focus-visible:outline-focus ${fade(day.date, day.saait)}`}
                data-key={key}
                tabIndex={key === active ? 0 : -1}
                onClick={() => {
                  onOpenDay(day.date);
                }}
              >
                <SlotMark size="md" state={state} />
              </Tooltip.Trigger>
              <Tooltip.Content>{says}</Tooltip.Content>
            </Tooltip>
          </div>
        );
      })}
    </div>
  );
}
