'use client';

import { SheetBody, SheetHeader, SheetHeading } from '@heroui/react';
import type { Calendar, CalendarDay } from '@mela/contracts';
import { SheetPanel } from '@mela/ui';
import type { ReactNode } from 'react';

import { DaySlots, type SlotAction } from './day-slots';
import { useCalendarWords } from './use-calendar-words';

export type DaySheetProps = {
  calendar: Calendar;
  halls: Calendar['halls'];
  day: CalendarDay;
  canWrite: boolean;
  onAct: (action: SlotAction) => void;
  onClose: () => void;
  /** A slot's own sheet, opened from a row, stacked in front of this one. */
  children?: ReactNode;
};

/**
 * A day of the month beside the grid (decision 820): every hall and shift in words, each with its
 * one action. A slot's sheet opens from a row, so a cell never has to be the size of a fingertip.
 */
export function DaySheet({
  calendar,
  halls,
  day,
  canWrite,
  onAct,
  onClose,
  children,
}: DaySheetProps) {
  const { dayTitle } = useCalendarWords(calendar, halls);
  const title = dayTitle(day.date);

  return (
    <SheetPanel label={title} width="md" onClose={onClose}>
      <SheetHeader>
        <SheetHeading>{title}</SheetHeading>
      </SheetHeader>
      <SheetBody>
        <DaySlots calendar={calendar} canWrite={canWrite} day={day} halls={halls} onAct={onAct} />
        {children}
      </SheetBody>
    </SheetPanel>
  );
}
