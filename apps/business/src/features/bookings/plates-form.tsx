import { zodResolver } from '@hookform/resolvers/zod';
import { MAX_PLATES } from '@mela/contracts';
import { Button } from 'heroui-native';
import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { View } from 'react-native';
import { useTranslations } from 'use-intl';
import { z } from 'zod';

import { useDiscardGuard } from '../../shared/discard-guard';
import { FormField, Notice } from '../../shared/form-parts';

type PlatesFormProps = {
  /** The plates quoted, or the guests the family gave, to start from. */
  initial: number | null;
  onSend: (plates: number) => Promise<string | null>;
};

/**
 * A new plate count for a booking the family agreed (P1g): until the final count is due by the
 * terms. A new total goes to the family as a quote to accept.
 */
export function PlatesForm({ initial, onSend }: PlatesFormProps) {
  const t = useTranslations('bookings.changes');
  const slot = useTranslations('slot');
  const schema = useMemo(
    () =>
      z.object({
        plates: z
          .string()
          .trim()
          .refine(
            (value) => /^\d{1,4}$/.test(value) && Number(value) >= 1 && Number(value) <= MAX_PLATES,
            t('platesInvalid'),
          ),
      }),
    [t],
  );
  const [problem, setProblem] = useState<string | null>(null);
  const { control, handleSubmit, formState } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { plates: initial === null ? '' : String(initial) },
  });
  useDiscardGuard(formState);
  const submit = handleSubmit(async ({ plates }) => {
    setProblem(null);
    setProblem(await onSend(Number(plates)));
  });

  return (
    <View className="gap-5">
      {problem !== null && <Notice status="danger" title={problem} />}
      <FormField
        autoFocus
        control={control}
        description={t('platesHint')}
        kind="count"
        label={t('platesLabel')}
        name="plates"
        onReturn={{ send: () => void submit() }}
      />
      <Button
        isDisabled={formState.isSubmitting}
        onPress={() => {
          void submit();
        }}
      >
        {formState.isSubmitting ? slot('sending') : t('platesSave')}
      </Button>
    </View>
  );
}
