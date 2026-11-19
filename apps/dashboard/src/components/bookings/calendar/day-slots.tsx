'use client';

import { Button, Heading, Paragraph } from '@heroui/react';
import type { Calendar, CalendarDay, CalendarSlot, SlotState } from '@mela/contracts';
import { StatusChip, type StatusTone } from '@mela/ui';
import type { Route } from 'next';

import { slotOf } from '../../../lib/venue-calendar';
import { TextLink } from '../../../shared/text-link';

import { SaaitTag } from './saait-tag';
import { useCalendarWords } from './use-calendar-words';

/** A slot's word in the status tones (decision 740): free is said plainly, with no chip. */
const TONES: Record<Exclude<SlotState, 'FREE'>, StatusTone> = {
  HELD: 'attention',
  CONFIRMED: 'live',
  COMPLETED: 'neutral',
  BLOCKED: 'neutral',
};

export type SlotAction = { date: string; slot: CalendarSlot };

export type DaySlotsProps = {
  calendar: Calendar;
  halls: Calendar['halls'];
  day: CalendarDay;
  canWrite: boolean;
  /** Hold a free slot or waitlist a taken one, in the slot's own sheet. */
  onAct: (action: SlotAction) => void;
};

/**
 * One day's halls by shift, in words a phone reads outright (doc 22's fifth rule; decision 820):
 * free with Hold beside it, or whose it is, as a link to their booking, with Waitlist beside it.
 * The Day sheet shows it beside the month, and a phone under its week strip.
 */
export function DaySlots({ calendar, halls, day, canWrite, onAct }: DaySlotsProps) {
  const { t, stateWord } = useCalendarWords(calendar, halls);
  const isPast = day.date < calendar.today;
  const canAct = canWrite && !isPast;

  return (
    <div className="flex flex-col gap-4">
      {(day.saait.length > 0 || isPast) && (
        <div className="flex flex-wrap items-center gap-1.5">
          {day.saait.map((kind) => (
            <SaaitTag key={kind}>{t(`saait.${kind}`)}</SaaitTag>
          ))}
          {isPast && (
            <Paragraph className="text-muted" size="sm">
              {t('calendar.past')}
            </Paragraph>
          )}
        </div>
      )}
      {halls.map((hall) => (
        <section key={hall.id} aria-label={hall.name}>
          <Heading className="text-sm font-semibold" level={3}>
            {hall.name}
          </Heading>
          <ul className="flex flex-col divide-y divide-separator">
            {calendar.shifts.map((shift) => {
              const slot = slotOf(day, hall.id, shift.id);

              if (!slot) {
                return null;
              }

              const named = { hall: hall.name, shift: shift.name };

              return (
                <li key={shift.id} className="flex min-h-12 items-center gap-3 py-1.5">
                  <span className="w-20 shrink-0 truncate text-sm text-muted">{shift.name}</span>
                  <span className="flex min-w-0 flex-1 flex-col items-start gap-0.5">
                    {slot.state === 'FREE' ? (
                      <span className="text-sm">{stateWord('FREE')}</span>
                    ) : (
                      <StatusChip tone={TONES[slot.state]}>{stateWord(slot.state)}</StatusChip>
                    )}
                    {slot.bookingId && slot.familyName && (
                      <span className="max-w-full truncate text-sm">
                        <TextLink href={`/venue/bookings/${slot.bookingId}` as Route}>
                          {slot.familyName}
                        </TextLink>
                        {slot.waiting > 0 && (
                          <span className="text-muted">
                            {' · '}
                            {t('calendar.waiting', { count: slot.waiting })}
                          </span>
                        )}
                      </span>
                    )}
                  </span>
                  {canAct && slot.state !== 'COMPLETED' && (
                    <Button
                      aria-label={t(
                        slot.state === 'FREE' ? 'calendar.holdSlot' : 'calendar.waitlistSlot',
                        named,
                      )}
                      className="shrink-0"
                      size="sm"
                      variant="tertiary"
                      onPress={() => {
                        onAct({ date: day.date, slot });
                      }}
                    >
                      {t(slot.state === 'FREE' ? 'calendar.hold' : 'calendar.waitlist')}
                    </Button>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
