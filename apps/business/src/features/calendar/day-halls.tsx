import { slotOf, type Calendar, type CalendarDay, type CalendarSlot } from '@mela/contracts';
import { adDay, bsDate } from '@mela/i18n';
import { Text } from '@mela/native/text';
import { IconTile } from '@mela/native/ui/icon-tile';
import { ListCard, ListRow } from '@mela/native/ui/row';
import { Section } from '@mela/native/ui/section';
import { Button, Chip } from 'heroui-native';
import { View } from 'react-native';
import { useLocale, useTranslations } from 'use-intl';

import { SLOT_LOOKS, useSlotWord } from './slot-words';

export type DayHallsProps = {
  calendar: Calendar;
  halls: Calendar['halls'];
  day: CalendarDay;
  canWrite: boolean;
  /** Opens one hall's shift on the day: hold it, waitlist it, or read whose it is. */
  onOpenSlot: (slot: CalendarSlot) => void;
};

/**
 * One day's halls by shift, in words (doc 22's fifth rule; decision 820): each hall a card of its
 * shifts, each led by its state's mark, free with Hold at its end, or whose it is with Waitlist.
 * Someone who only reads opens a shift to read whose it is.
 */
export function DayHalls({ calendar, halls, day, canWrite, onOpenSlot }: DayHallsProps) {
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
            <ListCard inset="leading">
              {calendar.shifts.map((shift) => {
                const slot = slotOf(day, hall.id, shift.id);

                return (
                  slot && (
                    <SlotLine
                      canAct={canWrite && !isPast && slot.state !== 'COMPLETED'}
                      hall={hall.name}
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

type SlotLineProps = {
  hall: string;
  shift: string;
  slot: CalendarSlot;
  canAct: boolean;
  onOpen: () => void;
};

/**
 * A shift: its name, its state and whose it is, and the one thing to do about it. Where there is
 * something to do, its button is the way in, a control of its own for VoiceOver and TalkBack;
 * otherwise the row itself opens the shift.
 */
function SlotLine({ hall, shift, slot, canAct, onOpen }: SlotLineProps) {
  const t = useTranslations('calendar');
  const slotWord = useSlotWord();
  const isFree = slot.state === 'FREE';
  const state = slotWord(slot.state);
  const who = [slot.familyName, slot.waiting > 0 ? t('waiting', { count: slot.waiting }) : null]
    .filter(Boolean)
    .join(' · ');
  const look = SLOT_LOOKS[slot.state];

  return (
    <ListRow
      accessibilityLabel={
        canAct ? undefined : t('openSlot', { hall, shift, state: who ? `${state}, ${who}` : state })
      }
      leading={<IconTile name={look.icon} tone={look.tone} />}
      onPress={canAct ? undefined : onOpen}
      subtitle={who ? `${state} · ${who}` : state}
      title={shift}
      trailing={
        canAct ? (
          <Button
            accessibilityLabel={t(isFree ? 'holdSlot' : 'waitlistSlot', { hall, shift })}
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
