import { zodResolver } from '@hookform/resolvers/zod';
import type { ShiftInput, ShiftView } from '@mela/contracts';
import { shiftEnd } from '@mela/contracts';
import { useState } from 'react';
import { useController, useForm } from 'react-hook-form';
import { View } from 'react-native';
import { useTranslations } from 'use-intl';
import { z } from 'zod';

import { useDiscardGuard } from '../../shared/discard-guard';
import { FormField, FormGroup, Notice } from '../../shared/form-parts';

import { ClockField, FormButtons } from './venue-form-parts';

type ShiftWords = ReturnType<typeof useTranslations<'venue.shift'>>;

const shiftFormSchema = (t: ShiftWords) =>
  z.object({
    name: z.string().trim().min(1, t('nameRequired')).max(40),
    startMinute: z.int(),
    endMinute: z.int(),
  });

type ShiftValues = z.infer<ReturnType<typeof shiftFormSchema>>;

/** A new shift starts at the usual evening, 17:00 to 22:00, which most palaces let (doc 22). */
const EVENING = { startMinute: 17 * 60, endMinute: 22 * 60 };

export type ShiftFormProps = {
  /** Undefined for a new shift. */
  shift: ShiftView | undefined;
  /** Null once saved, else why not. */
  onSave: (body: ShiftInput) => Promise<string | null>;
  onRemove?: () => void;
};

/**
 * A shift the halls are let for (decision 1020): its name and two times of day in the phone's own
 * pickers, as rows of one card (decision 1080); an end before the start runs into the next day, as
 * 18:00 to 01:00 does.
 */
export function ShiftForm({ shift, onSave, onRemove }: ShiftFormProps) {
  const t = useTranslations('venue.shift');
  const words = useTranslations('venueApp');
  const [problem, setProblem] = useState<string | null>(null);
  const { control, handleSubmit, formState } = useForm<ShiftValues>({
    resolver: zodResolver(shiftFormSchema(t)),
    defaultValues: {
      name: shift?.name ?? '',
      startMinute: shift?.startMinute ?? EVENING.startMinute,
      endMinute: (shift?.endMinute ?? EVENING.endMinute) % (24 * 60),
    },
  });
  useDiscardGuard(formState);
  const starts = useController({ control, name: 'startMinute' }).field;
  const ends = useController({ control, name: 'endMinute' }).field;
  const submit = handleSubmit(async ({ name, startMinute, endMinute }) => {
    setProblem(null);
    setProblem(await onSave({ name, startMinute, endMinute: shiftEnd(startMinute, endMinute) }));
  });

  return (
    <View className="gap-5">
      {problem !== null && <Notice status="danger" title={problem} />}
      <FormGroup footer={words('pastMidnight')}>
        <FormField
          autoFocus={shift === undefined}
          control={control}
          description={t('nameHint')}
          kind="itemName"
          label={t('name')}
          name="name"
        />
        <ClockField label={t('starts')} minutes={starts.value} onChange={starts.onChange} />
        <ClockField label={t('ends')} minutes={ends.value} onChange={ends.onChange} />
      </FormGroup>
      <FormButtons
        isBusy={formState.isSubmitting}
        onRemove={onRemove}
        onSave={() => {
          void submit();
        }}
        saveLabel={shift === undefined ? t('add') : t('save')}
      />
    </View>
  );
}
