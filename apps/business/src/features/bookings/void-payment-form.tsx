import { VOID_REASON_MAX_LENGTH } from '@mela/contracts';
import { Notice as StateNotice } from '@mela/native/ui/notice';
import { Button } from 'heroui-native';
import { useMemo } from 'react';
import { View } from 'react-native';
import { useTranslations } from 'use-intl';
import { z } from 'zod';

import { FormField, Notice } from '../../shared/form-parts';
import { useTextForm } from '../../shared/use-text-form';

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
  const rule = useMemo(
    () => z.string().trim().min(3, t('reasonRequired')).max(VOID_REASON_MAX_LENGTH),
    [t],
  );
  const { control, problem, isSending, send } = useTextForm(rule, onSend);

  return (
    <View className="gap-5">
      <StateNotice description={t('description')} icon="refund" title={title} tone="danger" />
      {problem !== null && <Notice status="danger" title={problem} />}
      <FormField
        autoFocus
        control={control}
        kind="note"
        label={t('reason')}
        name="text"
        onReturn={{ send }}
      />
      <Button isDisabled={isSending} onPress={send} variant="danger">
        {isSending ? slot('sending') : t('add')}
      </Button>
    </View>
  );
}
