import type { CalendarSlot, EnquiryValues } from '@mela/contracts';
import { adDay, bsDate, whenInNepal } from '@mela/i18n';
import { Text } from '@mela/native/text';
import { Button } from 'heroui-native';
import { ScrollView, View } from 'react-native';
import { useLocale, useTranslations } from 'use-intl';

import { EnquiryForm } from '../../shared/enquiry-form';

export type SlotSheetProps = {
  date: string;
  slot: CalendarSlot;
  /** Whether this person may hold, and the day is still to come and the slot not done. */
  canAct: boolean;
  /** Logs the family and holds the slot, or waitlists them on it: null once done, else why not. */
  onSend: (values: EnquiryValues) => Promise<string | null>;
  onOpenBooking: (bookingId: string) => void;
};

/**
 * One hall for one shift on one day, from the calendar (doc 22, P1d; decision 996). Free: log the
 * family and hold it, in one step. Taken: whose it is, their booking, and the waitlist. A day that
 * has passed only says what happened.
 */
export function SlotSheet({ date, slot, canAct, onSend, onOpenBooking }: SlotSheetProps) {
  return (
    <ScrollView
      automaticallyAdjustKeyboardInsets
      contentContainerClassName="gap-6 p-6"
      contentInsetAdjustmentBehavior="automatic"
      keyboardShouldPersistTaps="handled"
    >
      <SlotAbout date={date} onOpenBooking={onOpenBooking} slot={slot} />
      {canAct && <Form isFree={slot.state === 'FREE'} onSend={onSend} />}
    </ScrollView>
  );
}

type SlotAboutProps = Pick<SlotSheetProps, 'date' | 'slot' | 'onOpenBooking'>;

/** The day, who has the slot and for how long, a way to their booking, and who waits on it. */
function SlotAbout({ date, slot, onOpenBooking }: SlotAboutProps) {
  const t = useTranslations('slot');
  const language = useLocale();
  const family = slot.familyName ?? '';
  const says = {
    FREE: t('free'),
    HELD: t('heldBy', {
      family,
      until: slot.heldUntil ? whenInNepal(slot.heldUntil, language) : '',
    }),
    CONFIRMED: t('bookedBy', { family }),
    COMPLETED: t('bookedBy', { family }),
    BLOCKED: t('takenBy', { family }),
  } satisfies Record<CalendarSlot['state'], string>;
  const { bookingId } = slot;

  return (
    <View className="gap-2">
      <Text className="text-lg font-semibold text-foreground">
        {`${bsDate(date, language)} · ${adDay(date, language)}`}
      </Text>
      <Text className="text-base text-muted">{says[slot.state]}</Text>
      {slot.state !== 'FREE' && (
        <Text className="text-sm text-muted">{t('waitingCount', { count: slot.waiting })}</Text>
      )}
      {bookingId !== null && (
        <Button
          className="mt-2 self-start"
          onPress={() => {
            onOpenBooking(bookingId);
          }}
          variant="secondary"
        >
          {t('openBooking', { family })}
        </Button>
      )}
    </View>
  );
}

type FormProps = { isFree: boolean; onSend: SlotSheetProps['onSend'] };

/** The family as taken down from the call, then hold or waitlist, in one request. */
function Form({ isFree, onSend }: FormProps) {
  const t = useTranslations('slot');

  return (
    <EnquiryForm
      onSend={onSend}
      send={t(isFree ? 'hold' : 'waitlist')}
      title={t(isFree ? 'holdTitle' : 'waitlistTitle')}
    />
  );
}
