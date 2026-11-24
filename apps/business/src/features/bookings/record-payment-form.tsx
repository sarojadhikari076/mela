import { zodResolver } from '@hookform/resolvers/zod';
import {
  createRequestKeys,
  PAYER_MAX_LENGTH,
  PAYMENT_METHODS,
  PAYMENT_REFERENCE_MAX_LENGTH,
  VENUE_BILL_NUMBER_MAX_LENGTH,
  type RecordPaymentInput,
} from '@mela/contracts';
import { currencySymbol } from '@mela/i18n';
import { formatAmount, parseAmount } from '@mela/pricing';
import { randomUUID } from 'expo-crypto';
import { Button } from 'heroui-native';
import { useMemo, useState } from 'react';
import { useController, useForm, useWatch, type Control } from 'react-hook-form';
import { View } from 'react-native';
import { useTranslations } from 'use-intl';
import { z } from 'zod';

import {
  ChoiceField,
  FormField,
  FormGroup,
  Notice,
  SwitchRow,
  WideRow,
} from '../../shared/form-parts';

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

/** An amount a tap fills in, such as the next instalment, with who pays it where that's known. */
export type QuickAmount = { key: string; label: string; amountMinor: number; payer?: string };

/** The form's text back to what the API takes: no reference for cash, none for an empty field. */
function bodyOf(values: RecordValues) {
  return {
    amountMinor: parseAmount(values.amount) ?? 0,
    method: values.method,
    payer: values.payer,
    reference: values.method === 'CASH' || values.reference === '' ? null : values.reference,
    venueBillNumber: values.venueBillNumber === '' ? null : values.venueBillNumber,
    seen: values.seen,
  };
}

type RecordPaymentFormProps = {
  /** Who usually pays, from the schedule, or the family's name. */
  payer: string;
  /** The booking's currency, written before the amount. */
  currency: string;
  /** What is most likely being paid: the next instalment, and everything still due. */
  quickAmounts?: readonly QuickAmount[];
  /** Null once it's recorded, else why not. */
  onSend: (body: RecordPaymentInput) => Promise<string | null>;
  /** Makes this payment's key; a test passes its own. */
  makeKey?: () => string;
};

/**
 * Records money a family paid the venue (decision 724; decision 999). "Seen" is off unless the
 * cashier turns it on: a QR screenshot is recorded, and gets its receipt only once the money is in
 * the account. The key follows the payment (decision 1057): the same amount, method and payer sent
 * again, after a lost signal or a retried tap, keeps its key and is recorded once, and an edited
 * amount gets a new key, so the API can't answer it with the first payment. The reference, the bill
 * number and "seen" are left out of it, as the API leaves them out: changing one of those must not
 * record the money a second time. One card of rows, the method a menu row and "seen" its last
 * row (decision 1080).
 */
export function RecordPaymentForm({
  payer,
  currency,
  quickAmounts = [],
  onSend,
  makeKey = randomUUID,
}: RecordPaymentFormProps) {
  const t = useTranslations('money');
  const slot = useTranslations('slot');
  const schema = useMemo(() => recordFormSchema(t), [t]);
  const [keyFor] = useState(() => createRequestKeys(makeKey));
  const [problem, setProblem] = useState<string | null>(null);
  const { control, handleSubmit, formState, setValue } = useForm({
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
  // Cash has no transaction id: the field is for a wallet, a bank or a cheque.
  const isCash = useWatch({ control, name: 'method' }) === 'CASH';
  const submit = handleSubmit(async (values) => {
    const body = bodyOf(values);

    setProblem(null);
    setProblem(
      await onSend({
        key: keyFor({ amountMinor: body.amountMinor, method: body.method, payer: body.payer }),
        ...body,
      }),
    );
  });

  return (
    <View className="gap-5">
      {problem !== null && <Notice status="danger" title={problem} />}
      <FormGroup>
        <FormField
          autoFocus
          control={control}
          kind="amount"
          label={t('record.amount')}
          name="amount"
          placeholder="0"
          prefix={currencySymbol(currency)}
        />
        {quickAmounts.length > 0 && (
          <WideRow>
            <QuickAmounts
              amounts={quickAmounts}
              onPick={(quick) => {
                setValue('amount', formatAmount(quick.amountMinor).replace(/\.00$/, ''), {
                  shouldValidate: true,
                });

                if (quick.payer !== undefined) {
                  setValue('payer', quick.payer, { shouldValidate: true });
                }
              }}
            />
          </WideRow>
        )}
        <ChoiceField
          control={control}
          label={t('record.method')}
          name="method"
          options={PAYMENT_METHODS.map((value) => ({ value, label: t(`method.${value}`) }))}
        />
        <FormField control={control} kind="familyName" label={t('record.payer')} name="payer" />
        {!isCash && (
          <FormField
            control={control}
            description={t('record.referenceDescription')}
            kind="reference"
            label={t('record.reference')}
            name="reference"
          />
        )}
        <FormField
          control={control}
          description={t('record.billDescription')}
          kind="reference"
          label={t('record.billNumber')}
          name="venueBillNumber"
        />
        <SeenSwitch control={control} />
      </FormGroup>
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

type QuickAmountsProps = {
  amounts: readonly QuickAmount[];
  onPick: (quick: QuickAmount) => void;
};

/**
 * The amounts a family most often brings, a tap each (decision 1015): the next instalment, with
 * who pays it, and everything still due, so the cashier types only what's unusual.
 */
function QuickAmounts({ amounts, onPick }: QuickAmountsProps) {
  const t = useTranslations('money.record');

  return (
    <View className="flex-row flex-wrap gap-2">
      {amounts.map((quick) => (
        <Button
          accessibilityLabel={t('quickLabel', { amount: quick.label })}
          key={quick.key}
          onPress={() => {
            onPick(quick);
          }}
          size="sm"
          variant="secondary"
        >
          <Button.Label>{quick.label}</Button.Label>
        </Button>
      ))}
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
    <SwitchRow
      description={t('seenDescription')}
      label={t('seen')}
      onChange={onChange}
      value={value}
    />
  );
}
