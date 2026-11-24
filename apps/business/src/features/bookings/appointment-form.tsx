import { APPOINTMENT_KINDS, type AppointmentKind } from '@mela/contracts';
import { addDays, dateInNepal } from '@mela/i18n';
import { Segment } from '@mela/native/ui/segment';
import { Button, useThemeColor } from 'heroui-native';
import { useState } from 'react';
import { TextInput, View } from 'react-native';
import { useTranslations } from 'use-intl';

import { FieldRow, FormGroup, Notice, WideRow } from '../../shared/form-parts';
import { WhenField } from '../../shared/when-field';

export type AppointmentValues = { kind: AppointmentKind; at: Date; note: string };

/** Tomorrow at eleven in Nepal, when a family most often comes to see the hall. */
export function tomorrowAtEleven(now: Date): Date {
  return new Date(`${addDays(dateInNepal(now), 1)}T11:00:00+05:45`);
}

type AppointmentFormProps = {
  /** Null once it's booked, else why not. */
  onSend: (values: AppointmentValues) => Promise<string | null>;
  now?: Date;
};

/**
 * A visit to see the hall or a tasting of the menu, at a day and time in Nepal's clock: the kind
 * a segmented choice, the time its sheet's calendar with Bikram Sambat days, and the note under
 * its label, all rows of one card (decision 1080).
 */
export function AppointmentForm({ onSend, now = new Date() }: AppointmentFormProps) {
  const [placeholder, accent] = useThemeColor(['field-placeholder', 'accent']);
  const t = useTranslations('bookings.booking');
  const slot = useTranslations('slot');
  const kinds = useTranslations('bookings.appointmentKind');
  const [values, setValues] = useState<AppointmentValues>(() => ({
    kind: 'VISIT',
    at: tomorrowAtEleven(now),
    note: '',
  }));
  const [problem, setProblem] = useState<string | null>(null);
  const [isSending, setIsSending] = useState(false);

  return (
    <View className="gap-5">
      {problem !== null && <Notice status="danger" title={problem} />}
      <FormGroup>
        <WideRow>
          <Segment
            label={t('appointmentKind')}
            onChange={(kind) => {
              setValues((before) => ({ ...before, kind }));
            }}
            options={APPOINTMENT_KINDS.map((kind) => ({ value: kind, label: kinds(kind) }))}
            value={values.kind}
          />
        </WideRow>
        <WhenField
          label={t('appointmentAt')}
          onChange={(at) => {
            setValues((before) => ({ ...before, at }));
          }}
          value={values.at}
        />
        <FieldRow isStacked label={t('appointmentNote')}>
          <TextInput
            accessibilityLabel={t('appointmentNote')}
            className="min-h-16 py-1 text-base font-normal text-foreground"
            maxLength={1_000}
            multiline
            onChangeText={(note) => {
              setValues((before) => ({ ...before, note }));
            }}
            placeholderTextColor={placeholder}
            selectionColor={accent}
            style={{ textAlignVertical: 'top' }}
            value={values.note}
          />
        </FieldRow>
      </FormGroup>
      <Button
        isDisabled={isSending}
        onPress={() => {
          setIsSending(true);
          setProblem(null);
          void onSend(values).then((answer) => {
            setProblem(answer);
            setIsSending(false);
          });
        }}
      >
        {isSending ? slot('sending') : t('addAppointment')}
      </Button>
    </View>
  );
}
