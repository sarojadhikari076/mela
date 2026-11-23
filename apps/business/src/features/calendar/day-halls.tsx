import { slotOf, type Calendar, type CalendarDay, type CalendarSlot } from '@mela/contracts';
import { adDay, bsDate } from '@mela/i18n';
import { Text } from '@mela/native/text';
import { ListCard, ListRow, type RowTone } from '@mela/native/ui/row';
import { Section } from '@mela/native/ui/section';
import { Button, Chip } from 'heroui-native';
import { View } from 'react-native';
import { useLocale, useTranslations } from 'use-intl';

import { useSlotWord } from './slot-words';

export type DayHallsProps = {
  calendar: Calendar;
  halls: Calendar['halls'];
  day: CalendarDay;
  canWrite: boolean;
  /** Opens one hall's shift on the day: hold it, waitlist it, or read whose it is. */
  onOpenSlot: (slot: CalendarSlot) => void;
  /** The booking being held or moved: its own slots offer nothing. */
  ownBookingId?: string;
};

/** What a shift's line says by its colour: free green, held amber, the rest quiet. */
const SLOT_TONES = {
  FREE: 'success',
  HELD: 'warning',
  CONFIRMED: 'muted',
  COMPLETED: 'muted',
  BLOCKED: 'muted',
} as const satisfies Record<CalendarSlot['state'], RowTone>;

/**
 * One day's halls by shift, in words (doc 22's fifth rule; decision 820): each hall a plain list
 * of its shifts, its state in words and colour (free green, held amber), free with Hold at its
 * end, or whose it is with Waitlist. Someone who only reads opens a shift to read whose it is.
 * While a family's date is moved, their own shifts say so and offer nothing (decision 1015).
 */
export function DayHalls({
  calendar,
  halls,
  day,
  canWrite,
  onOpenSlot,
  ownBookingId,
}: DayHallsProps) {
  const t = useTranslations('calendar');
  const saait = useTranslations('booking.saait');
  const language = useLocale();
  const isPast = day.date < calendar.today;

  return (
    <Section title={`${bsDate(day.date, language)} · ${adDay(day.date, language)}`}>
      {(day.saait.length > 0 || isPast) && (
        <View className="flex-row flex-wrap items-center gap-2">
          {day.saait.map((kind) => (
            <Chip color="warning" key={kind} size="sm" variant="soft">
              {saait(kind)}
            </Chip>
          ))}
          {isPast && <Text className="text-sm text-muted">{t('past')}</Text>}
        </View>
      )}
      <View className="gap-5">
        {halls.map((hall) => (
          <View className="gap-2" key={hall.id}>
            <Text className="text-sm font-medium text-muted">{hall.name}</Text>
            <ListCard>
              {calendar.shifts.map((shift) => {
                const slot = slotOf(day, hall.id, shift.id);
                const isOwn = slot?.bookingId !== null && slot?.bookingId === ownBookingId;

                return (
                  slot && (
                    <SlotLine
                      canAct={canWrite && !isPast && !isOwn && slot.state !== 'COMPLETED'}
                      hall={hall.name}
                      isOwn={isOwn}
                      key={shift.id}
                      onOpen={() => {
                        onOpenSlot(slot);
                      }}
                      shift={shift.name}
                      slot={slot}
                    />
                  )
                );
              })}
            </ListCard>
          </View>
        ))}
      </View>
    </Section>
  );
}

/**
 * A shift's state in words, and whose it is with who waits on it: the family's own date, while
 * it's moved, says so in place of their name.
 */
function useSlotWords(slot: CalendarSlot, isOwn: boolean) {
  const t = useTranslations('calendar');
  const slotWord = useSlotWord();
  const own = slot.state === 'BLOCKED' ? t('ownBlocked') : t('ownSlot');
  const who = [
    isOwn ? null : slot.familyName,
    slot.waiting > 0 ? t('waiting', { count: slot.waiting }) : null,
  ]
    .filter(Boolean)
    .join(' · ');

  return { state: isOwn ? own : slotWord(slot.state), who };
}

type SlotLineProps = {
  hall: string;
  shift: string;
  slot: CalendarSlot;
  canAct: boolean;
  /** This family's own date, or a shift it blocks, while their date is held or moved. */
  isOwn: boolean;
  onOpen: () => void;
};

/**
 * A shift: its name, its state and whose it is, and the one thing to do about it. Where there is
 * something to do, its button is the way in, a control of its own for VoiceOver and TalkBack;
 * otherwise the row itself opens the shift.
 */
function SlotLine({ hall, shift, slot, canAct, isOwn, onOpen }: SlotLineProps) {
  const t = useTranslations('calendar');
  const isFree = slot.state === 'FREE';
  const { state, who } = useSlotWords(slot, isOwn);

  return (
    <ListRow
      accessibilityLabel={
        canAct ? undefined : t('openSlot', { hall, shift, state: who ? `${state}, ${who}` : state })
      }
      // The family's own date opens nothing while it's being moved: there's nothing to do to it.
      onPress={canAct || isOwn ? undefined : onOpen}
      subtitle={who ? `${state} · ${who}` : state}
      subtitleTone={isOwn ? 'muted' : SLOT_TONES[slot.state]}
      title={shift}
      trailing={
        canAct ? (
          <Button
            accessibilityLabel={t(isFree ? 'holdSlot' : 'waitlistSlot', { hall, shift })}
            className="h-8 px-3.5"
            onPress={onOpen}
            size="sm"
            variant={isFree ? 'secondary' : 'tertiary'}
          >
            {t(isFree ? 'hold' : 'waitlist')}
          </Button>
        ) : undefined
      }
    />
  );
}
