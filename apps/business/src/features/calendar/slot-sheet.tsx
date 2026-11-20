import { zodResolver } from '@hookform/resolvers/zod';
import {
  BOOKING_OCCASIONS,
  BOOKING_SOURCES,
  enquiryFormSchema,
  NEW_ENQUIRY,
  type CalendarSlot,
  type EnquiryValues,
} from '@mela/contracts';
import { adDay, bsDate, whenInNepal } from '@mela/i18n';
import { Text } from '@mela/native/text';
import { Button } from 'heroui-native';
import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { ScrollView, View } from 'react-native';
import { useLocale, useTranslations } from 'use-intl';

import { ChoiceField, FormField, Notice } from '../../shared/form-parts';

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
      {canAct && <EnquiryForm isFree={slot.state === 'FREE'} onSend={onSend} />}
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

type EnquiryFormProps = { isFree: boolean; onSend: SlotSheetProps['onSend'] };

/** The family as taken down from the call, then hold or waitlist, in one request. */
function EnquiryForm({ isFree, onSend }: EnquiryFormProps) {
  const t = useTranslations('slot');
  const words = useTranslations('enquiry');
  const booking = useTranslations('booking');
  const schema = useMemo(() => enquiryFormSchema(words), [words]);
  const [problem, setProblem] = useState<string | null>(null);
  const { control, handleSubmit, formState, setFocus } = useForm({
    resolver: zodResolver(schema),
    defaultValues: NEW_ENQUIRY,
  });
  const submit = handleSubmit(async (values) => {
    setProblem(null);
    setProblem(await onSend(values));
  });

  return (
    <View className="gap-4">
      <Text accessibilityRole="header" className="text-lg font-semibold text-foreground">
        {t(isFree ? 'holdTitle' : 'waitlistTitle')}
      </Text>
      {problem !== null && <Notice status="danger" title={problem} />}
      <FormField
        control={control}
        description={words('familyNameHint')}
        kind="familyName"
        label={words('familyName')}
        name="familyName"
        onReturn={{
          next: () => {
            setFocus('phone');
          },
        }}
      />
      <FormField
        control={control}
        description={words('phoneHint')}
        kind="phone"
        label={words('phone')}
        name="phone"
      />
      <ChoiceField
        control={control}
        label={words('occasion')}
        name="occasion"
        options={BOOKING_OCCASIONS.map((value) => ({
          value,
          label: booking(`occasion.${value}`),
        }))}
      />
      <FormField control={control} kind="count" label={words('guests')} name="guests" />
      <ChoiceField
        control={control}
        label={words('source')}
        name="source"
        options={BOOKING_SOURCES.map((value) => ({ value, label: booking(`source.${value}`) }))}
      />
      <FormField control={control} kind="note" label={words('notes')} name="notes" />
      <Button
        isDisabled={formState.isSubmitting}
        onPress={() => {
          void submit();
        }}
      >
        {formState.isSubmitting ? t('sending') : t(isFree ? 'hold' : 'waitlist')}
      </Button>
    </View>
  );
}
