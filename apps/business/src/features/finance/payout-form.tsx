import { zodResolver } from '@hookform/resolvers/zod';
import {
  createRequestKeys,
  minorToDecimal,
  type LedgerBalance,
  type RequestPayout,
} from '@mela/contracts';
import { currencySymbol, formatMoney } from '@mela/i18n';
import { Text } from '@mela/native/text';
import { Icon } from '@mela/native/ui/icon';
import { parseAmount } from '@mela/pricing';
import { randomUUID } from 'expo-crypto';
import { Button } from 'heroui-native';
import { useMemo, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { View } from 'react-native';
import { useTranslations } from 'use-intl';
import { z } from 'zod';

import { FormField, FormGroup, Notice } from '../../shared/form-parts';

export type PayoutFormProps = {
  /** What a payout could send today. */
  available: LedgerBalance['available'];
  /** Where it goes: the account on Mela's approved check. */
  bankName: string;
  accountNumberLast4: string;
  /** Null once asked for, else why not. */
  onAsk: (request: RequestPayout) => Promise<string | null>;
  /** Makes a request's key; a test passes its own. */
  makeKey?: () => string;
};

/**
 * The owner asks for what is available, or part of it, to be paid to the checked bank account
 * (decision 466), as the dashboard asks. The server decides what is available and refuses more;
 * this only asks, and says where the money goes first; the amount is a row of a group (decision
 * 1080). The key follows the amount (decision 1057):
 * a second tap, or a retry after a lost answer, asks again with the same key and gets the one
 * payout, and an edited amount is a new request.
 */
export function PayoutForm({
  available,
  bankName,
  accountNumberLast4,
  onAsk,
  makeKey = randomUUID,
}: PayoutFormProps) {
  const t = useTranslations('finance.bank');
  const most = formatMoney(available);
  const schema = useMemo(
    () =>
      z.object({
        amount: z.string().refine(
          (value) => {
            const minor = parseAmount(value);

            return minor !== null && minor > 0 && minor <= available.amountMinor;
          },
          t('badAmount', { most }),
        ),
      }),
    [available.amountMinor, most, t],
  );
  const [keyFor] = useState(() => createRequestKeys(makeKey));
  const [problem, setProblem] = useState<string | null>(null);
  const { control, handleSubmit, formState } = useForm({
    resolver: zodResolver(schema),
    mode: 'onChange',
    defaultValues: { amount: minorToDecimal(available.amountMinor) },
  });
  const amountMinor = parseAmount(useWatch({ control, name: 'amount' }));
  const isValid = amountMinor !== null && amountMinor > 0 && amountMinor <= available.amountMinor;
  const ask = handleSubmit(async (values) => {
    const body = { currency: available.currency, amountMinor: parseAmount(values.amount) ?? 0 };

    setProblem(null);
    setProblem(await onAsk({ clientKey: keyFor(body), ...body }));
  });

  return (
    <View className="gap-5">
      {problem !== null && <Notice status="danger" title={problem} />}
      <Text className="text-base text-foreground">
        {t('askBody', { bank: bankName, last4: accountNumberLast4 })}
      </Text>
      <FormGroup footer={t('amountHint', { most })}>
        <FormField
          control={control}
          kind="amount"
          label={t('amount')}
          name="amount"
          prefix={currencySymbol(available.currency)}
        />
      </FormGroup>
      <Button
        isDisabled={formState.isSubmitting || !isValid}
        onPress={() => {
          void ask();
        }}
      >
        <Icon name="payout" size={17} tone="accent-foreground" />
        <Button.Label>
          {t('confirm', {
            amount: formatMoney({
              currency: available.currency,
              amountMinor: isValid ? amountMinor : 0,
            }),
          })}
        </Button.Label>
      </Button>
    </View>
  );
}
