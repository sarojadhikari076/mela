import { zodResolver } from '@hookform/resolvers/zod';
import {
  PAYER_MAX_LENGTH,
  PAYMENT_METHODS,
  PAYMENT_REFERENCE_MAX_LENGTH,
  VENUE_BILL_NUMBER_MAX_LENGTH,
  type RecordPaymentInput,
} from '@mela/contracts';
import { parseAmount } from '@mela/pricing';
import { randomUUID } from 'expo-crypto';
import { Button, Description, Label, Surface, Switch } from 'heroui-native';
import { useMemo, useState } from 'react';
import { useController, useForm, type Control } from 'react-hook-form';
import { View } from 'react-native';
import { useTranslations } from 'use-intl';
import { z } from 'zod';

import { ChoiceField, FormField, Notice } from '../../shared/form-parts';

type MoneyWords = ReturnType<typeof useTranslations<'money'>>;

/** The dashboard's rules for a payment (decision 724), in the account's words. */
const recordFormSchema = (t: MoneyWords) =>
  z.object({
    amount: z.string().refine((value) => (parseAmount(value) ?? 0) > 0, t('record.amountRequired')),
    method: z.enum(PAYMENT_METHODS),
    payer: z.string().trim().min(1, t('record.payerRequired')).max(PAYER_MAX_LENGTH),
    reference: z.string().trim().max(PAYMENT_REFERENCE_MAX_LENGTH),
    venueBillNumber: z.string().trim().max(VENUE_BILL_NUMBER_MAX_LENGTH),
    seen: z.boolean(),
  });

type RecordValues = z.infer<ReturnType<typeof recordFormSchema>>;

type RecordPaymentFormProps = {
  /** Who usually pays, from the schedule, or the family's name. */
  payer: string;
  /** Null once it's recorded, else why not. */
  onSend: (body: RecordPaymentInput) => Promise<string | null>;
  /** Makes this payment's key; a test passes its own. */
  makeKey?: () => string;
};

/**
 * Records money a family paid the venue (decision 724; decision 999). "Seen" is off unless the
 * cashier turns it on: a QR screenshot is recorded, and gets its receipt only once the money is in
 * the account. The key is made once, as the form opens, so a retried tap, or a request that
 * reached the API before the phone lost its signal, records one payment.
 */
export function RecordPaymentForm({ payer, onSend, makeKey = randomUUID }: RecordPaymentFormProps) {
  const t = useTranslations('money');
  const slot = useTranslations('slot');
  const schema = useMemo(() => recordFormSchema(t), [t]);
  const [key] = useState(makeKey);
  const [problem, setProblem] = useState<string | null>(null);
  const { control, handleSubmit, formState } = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      amount: '',
      method: 'CASH',
      payer,
      reference: '',
      venueBillNumber: '',
      seen: false,
    } satisfies RecordValues,
  });
  const submit = handleSubmit(async (values) => {
    setProblem(null);
    setProblem(
      await onSend({
        key,
        amountMinor: parseAmount(values.amount) ?? 0,
        method: values.method,
        payer: values.payer,
        reference: values.reference === '' ? null : values.reference,
        venueBillNumber: values.venueBillNumber === '' ? null : values.venueBillNumber,
        seen: values.seen,
      }),
    );
  });

  return (
    <View className="gap-5">
      {problem !== null && <Notice status="danger" title={problem} />}
      <FormField control={control} kind="amount" label={t('record.amount')} name="amount" />
      <ChoiceField
        control={control}
        label={t('record.method')}
        name="method"
        options={PAYMENT_METHODS.map((value) => ({ value, label: t(`method.${value}`) }))}
      />
      <FormField control={control} kind="familyName" label={t('record.payer')} name="payer" />
      <FormField
        control={control}
        description={t('record.referenceDescription')}
        kind="reference"
        label={t('record.reference')}
        name="reference"
      />
      <FormField
        control={control}
        description={t('record.billDescription')}
        kind="reference"
        label={t('record.billNumber')}
        name="venueBillNumber"
      />
      <SeenSwitch control={control} />
      <Button
        isDisabled={formState.isSubmitting}
        onPress={() => {
          void submit();
        }}
      >
        {formState.isSubmitting ? slot('sending') : t('record.add')}
      </Button>
    </View>
  );
}

type SeenSwitchProps = { control: Control<RecordValues> };

/** "I have seen this money arrive", and what that means, so a screenshot isn't taken as money. */
function SeenSwitch({ control }: SeenSwitchProps) {
  const t = useTranslations('money.record');
  const {
    field: { value, onChange },
  } = useController({ control, name: 'seen' });

  return (
    <Surface className="flex-row items-center gap-4">
      <View className="flex-1 gap-1">
        <Label>{t('seen')}</Label>
        <Description>{t('seenDescription')}</Description>
      </View>
      <Switch accessibilityLabel={t('seen')} isSelected={value} onSelectedChange={onChange} />
    </Surface>
  );
}
