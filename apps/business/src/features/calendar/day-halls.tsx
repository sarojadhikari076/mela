import { slotOf, type Calendar, type CalendarDay, type CalendarSlot } from '@mela/contracts';
import { adDay, bsDate } from '@mela/i18n';
import { Text } from '@mela/native/text';
import { Button, Card, Chip, Separator } from 'heroui-native';
import { Fragment } from 'react';
import { Pressable, View } from 'react-native';
import { useLocale, useTranslations } from 'use-intl';

import { SLOT_COLORS, useSlotWord } from './slot-words';

export type DayHallsProps = {
  calendar: Calendar;
  halls: Calendar['halls'];
  day: CalendarDay;
  canWrite: boolean;
  /** Opens one hall's shift on the day: hold it, waitlist it, or read whose it is. */
  onOpenSlot: (slot: CalendarSlot) => void;
};

/**
 * One day's halls by shift, in words (doc 22's fifth rule; decision 820): free with Hold beside
 * it, or whose it is, with Waitlist beside it. A shift opens its own sheet.
 */
export function DayHalls({ calendar, halls, day, canWrite, onOpenSlot }: DayHallsProps) {
  const t = useTranslations('calendar');
  const saait = useTranslations('booking.saait');
  const language = useLocale();
  const isPast = day.date < calendar.today;

  return (
    <View className="gap-4">
      <View className="gap-2">
        <Text accessibilityRole="header" className="text-lg font-semibold text-foreground">
          {`${bsDate(day.date, language)} · ${adDay(day.date, language)}`}
        </Text>
        {(day.saait.length > 0 || isPast) && (
          <View className="flex-row flex-wrap items-center gap-1.5">
            {day.saait.map((kind) => (
              <Chip key={kind} color="warning" size="sm" variant="soft">
                {saait(kind)}
              </Chip>
            ))}
            {isPast && <Text className="text-sm text-muted">{t('past')}</Text>}
          </View>
        )}
      </View>
      {halls.map((hall) => (
        <View key={hall.id} className="gap-2">
          <Text className="text-sm font-semibold text-muted">{hall.name}</Text>
          <Card className="py-1">
            <Card.Body>
              {calendar.shifts.map((shift, index) => {
                const slot = slotOf(day, hall.id, shift.id);

                return (
                  slot && (
                    <Fragment key={shift.id}>
                      {index > 0 && <Separator />}
                      <SlotLine
                        canAct={canWrite && !isPast && slot.state !== 'COMPLETED'}
                        hall={hall.name}
                        shift={shift.name}
                        slot={slot}
                        onOpen={() => {
                          onOpenSlot(slot);
                        }}
                      />
                    </Fragment>
                  )
                );
              })}
            </Card.Body>
          </Card>
        </View>
      ))}
    </View>
  );
}

type SlotLineProps = {
  hall: string;
  shift: string;
  slot: CalendarSlot;
  canAct: boolean;
  onOpen: () => void;
};

/** A shift: its name, free or whose, and the one thing to do about it. */
function SlotLine({ hall, shift, slot, canAct, onOpen }: SlotLineProps) {
  const t = useTranslations('calendar');
  const slotWord = useSlotWord();
  const isFree = slot.state === 'FREE';
  const state = slotWord(slot.state);
  const who = [slot.familyName, slot.waiting > 0 ? t('waiting', { count: slot.waiting }) : null]
    .filter(Boolean)
    .join(' · ');

  return (
    <View className="min-h-14 flex-row items-center gap-3 py-2">
      <Pressable
        accessibilityLabel={t('openSlot', { hall, shift, state: who ? `${state}, ${who}` : state })}
        accessibilityRole="button"
        className="flex-1 flex-row items-center gap-3"
        onPress={onOpen}
      >
        <Text className="w-20 text-sm text-muted" numberOfLines={1}>
          {shift}
        </Text>
        <View className="flex-1 items-start gap-1">
          {isFree ? (
            <Text className="text-base text-foreground">{state}</Text>
          ) : (
            <Chip color={SLOT_COLORS[slot.state]} size="sm" variant="soft">
              {state}
            </Chip>
          )}
          {who !== '' && (
            <Text className="text-sm text-foreground" numberOfLines={1}>
              {who}
            </Text>
          )}
        </View>
      </Pressable>
      {canAct && (
        <Button
          accessibilityLabel={t(isFree ? 'holdSlot' : 'waitlistSlot', { hall, shift })}
          onPress={onOpen}
          size="sm"
          variant={isFree ? 'primary' : 'tertiary'}
        >
          {t(isFree ? 'hold' : 'waitlist')}
        </Button>
      )}
    </View>
  );
}
