import { APPOINTMENT_KINDS, type AppointmentKind } from '@mela/contracts';
import { addDays, dateInNepal } from '@mela/i18n';
import { Button, Label, TagGroup, TextArea, TextField } from 'heroui-native';
import { useState } from 'react';
import { View } from 'react-native';
import { useTranslations } from 'use-intl';

import { Notice } from '../../shared/form-parts';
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

/** A visit to see the hall or a tasting of the menu, at a day and time in Nepal's clock. */
export function AppointmentForm({ onSend, now = new Date() }: AppointmentFormProps) {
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
      <TagGroup
        accessibilityLabel={t('appointmentKind')}
        onSelectionChange={(keys) => {
          const kind = APPOINTMENT_KINDS.find((each) => keys.has(each));

          if (kind) {
            setValues((before) => ({ ...before, kind }));
          }
        }}
        selectedKeys={[values.kind]}
        selectionMode="single"
      >
        <Label>{t('appointmentKind')}</Label>
        <TagGroup.List>
          {APPOINTMENT_KINDS.map((kind) => (
            <TagGroup.Item key={kind} id={kind}>
              {kinds(kind)}
            </TagGroup.Item>
          ))}
        </TagGroup.List>
      </TagGroup>
      <WhenField
        description={t('appointmentAtHint')}
        label={t('appointmentAt')}
        onChange={(at) => {
          setValues((before) => ({ ...before, at }));
        }}
        value={values.at}
      />
      <TextField>
        <Label>{t('appointmentNote')}</Label>
        <TextArea
          accessibilityLabel={t('appointmentNote')}
          maxLength={1_000}
          onChangeText={(note) => {
            setValues((before) => ({ ...before, note }));
          }}
          value={values.note}
        />
      </TextField>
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
