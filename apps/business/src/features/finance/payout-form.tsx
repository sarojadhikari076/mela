import { minorToDecimal, type LedgerBalance, type RequestPayout } from '@mela/contracts';
import { formatMoney } from '@mela/i18n';
import { Text } from '@mela/native/text';
import { Icon } from '@mela/native/ui/icon';
import { parseAmount } from '@mela/pricing';
import { Button, Description, Input, Label, TextField } from 'heroui-native';
import { useState } from 'react';
import { View } from 'react-native';
import { useTranslations } from 'use-intl';

import { Notice } from '../../shared/form-parts';

export type PayoutFormProps = {
  /** What a payout could send today. */
  available: LedgerBalance['available'];
  /** Where it goes: the account on Mela's approved check. */
  bankName: string;
  accountNumberLast4: string;
  /** Null once asked for, else why not. */
  onAsk: (request: RequestPayout) => Promise<string | null>;
};

/**
 * The owner asks for what is available, or part of it, to be paid to the checked bank account
 * (decision 466), as the dashboard asks. The server decides what is available and refuses more;
 * this only asks, and says where the money goes first.
 */
export function PayoutForm({ available, bankName, accountNumberLast4, onAsk }: PayoutFormProps) {
  const t = useTranslations('finance.bank');
  const [typed, setTyped] = useState(() => minorToDecimal(available.amountMinor));
  const [problem, setProblem] = useState<string | null>(null);
  const [isAsking, setIsAsking] = useState(false);
  const amountMinor = parseAmount(typed);
  const isValid = amountMinor !== null && amountMinor > 0 && amountMinor <= available.amountMinor;
  const most = formatMoney(available);

  const ask = async () => {
    if (amountMinor === null || !isValid) {
      setProblem(t('badAmount', { most }));
      return;
    }

    setProblem(null);
    setIsAsking(true);
    setProblem(await onAsk({ currency: available.currency, amountMinor }));
    setIsAsking(false);
  };

  return (
    <View className="gap-5">
      {problem !== null && <Notice status="danger" title={problem} />}
      <Text className="text-base text-foreground">
        {t('askBody', { bank: bankName, last4: accountNumberLast4 })}
      </Text>
      <TextField isInvalid={!isValid && typed.trim() !== ''}>
        <Label>{t('amount')}</Label>
        <Input
          accessibilityLabel={t('amount')}
          autoComplete="off"
          keyboardType="decimal-pad"
          onChangeText={setTyped}
          value={typed}
        />
        <Description>{t('amountHint', { most })}</Description>
      </TextField>
      <Button
        isDisabled={isAsking || !isValid}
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
