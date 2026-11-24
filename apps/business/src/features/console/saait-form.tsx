import { addSaaitDatesSchema, SAAIT_KINDS, type AddSaaitDates } from '@mela/contracts';
import { bikramSambatMonth, SAAIT_KIND_LABELS } from '@mela/i18n';
import { FormGroup } from '@mela/native/ui/form-group';
import { Button } from 'heroui-native';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { View } from 'react-native';

import { useDiscardGuard } from '../../shared/discard-guard';
import { ChoiceField, FormField, Notice } from '../../shared/form-parts';

export type SaaitFormProps = {
  /** The year shown, whose dates these are. */
  year: number;
  /** Null once added, else why not. */
  onAdd: (input: AddSaaitDates) => Promise<string | null>;
};

type Values = { kind: AddSaaitDates['kind']; month: string; days: string };

/** "3, 4, 12" as days; anything that isn't a whole number the API's rule refuses. */
const daysOf = (text: string) =>
  text
    .split(/[\s,]+/)
    .filter((part) => part !== '')
    .map((part) => (/^\d+$/.test(part) ? Number(part) : -1));

/**
 * Saait dates added a month at a time (decision 1032), as a pandit's list reads: what they're
 * auspicious for, the Bikram Sambat month, and its days. The API's own rules check them.
 */
export function SaaitForm({ year, onAdd }: SaaitFormProps) {
  const [problem, setProblem] = useState<string | null>(null);
  const { control, handleSubmit, formState, setError } = useForm<Values>({
    defaultValues: { kind: 'MARRIAGE', month: '1', days: '' },
  });
  useDiscardGuard(formState);
  const add = handleSubmit(async ({ kind, month, days }) => {
    setProblem(null);

    const parsed = addSaaitDatesSchema.safeParse({
      kind,
      year,
      month: Number(month),
      days: daysOf(days),
    });

    if (!parsed.success) {
      setError('days', { message: parsed.error.issues[0]?.message ?? 'Check the days' });
      return;
    }

    setProblem(await onAdd(parsed.data));
  });

  return (
    <View className="gap-5">
      {problem !== null && <Notice status="danger" title={problem} />}
      <FormGroup footer="Each day of the month, such as 3, 4, 12.">
        <ChoiceField
          control={control}
          label="Auspicious for"
          name="kind"
          options={SAAIT_KINDS.map((value) => ({ value, label: SAAIT_KIND_LABELS[value] }))}
        />
        <ChoiceField
          control={control}
          isOpenEnded
          label={`Month of ${String(year)}`}
          name="month"
          options={Array.from({ length: 12 }, (_, index) => ({
            value: String(index + 1),
            label: bikramSambatMonth(index + 1),
          }))}
        />
        <FormField control={control} kind="reference" label="Days" name="days" />
      </FormGroup>
      <Button
        isDisabled={formState.isSubmitting}
        onPress={() => {
          void add();
        }}
      >
        Add dates
      </Button>
    </View>
  );
}
