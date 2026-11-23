import { zodResolver } from '@hookform/resolvers/zod';
import { VOID_REASON_MAX_LENGTH } from '@mela/contracts';
import { Notice as StateNotice } from '@mela/native/ui/notice';
import { Button } from 'heroui-native';
import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { View } from 'react-native';
import { useTranslations } from 'use-intl';
import { z } from 'zod';

import { FormField, Notice } from '../../shared/form-parts';

type VoidPaymentFormProps = {
  /** "Rs 50,000 from Ram Magar", the payment it voids. */
  title: string;
  /** Null once it's voided, else why not. */
  onSend: (reason: string) => Promise<string | null>;
};

/** Voids a payment and its receipt with a reason; nothing is deleted (decision 724). */
export function VoidPaymentForm({ title, onSend }: VoidPaymentFormProps) {
  const t = useTranslations('money.void');
  const slot = useTranslations('slot');
  const schema = useMemo(
    () =>
      z.object({
        reason: z.string().trim().min(3, t('reasonRequired')).max(VOID_REASON_MAX_LENGTH),
      }),
    [t],
  );
  const [problem, setProblem] = useState<string | null>(null);
  const { control, handleSubmit, formState } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { reason: '' },
  });
  const submit = handleSubmit(async ({ reason }) => {
    setProblem(null);
    setProblem(await onSend(reason));
  });

  return (
    <View className="gap-5">
      <StateNotice description={t('description')} icon="refund" title={title} tone="danger" />
      {problem !== null && <Notice status="danger" title={problem} />}
      <FormField
        autoFocus
        control={control}
        kind="note"
        label={t('reason')}
        name="reason"
        onReturn={{ send: () => void submit() }}
      />
      <Button
        isDisabled={formState.isSubmitting}
        onPress={() => {
          void submit();
        }}
        variant="danger"
      >
        {formState.isSubmitting ? slot('sending') : t('add')}
      </Button>
    </View>
  );
}
