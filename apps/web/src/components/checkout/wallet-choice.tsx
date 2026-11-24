'use client';

import { LockFill } from '@gravity-ui/icons';
import { Label, Paragraph, Radio, RadioGroup } from '@heroui/react';
import {
  PAYMENT_PROVIDER_NAMES,
  type PaymentConfirmation,
  type PaymentProviderId,
} from '@mela/contracts';
import { Form, Problem } from '@mela/ui';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { RADIO_CARD } from '../radio-card';

import { PayButton } from './pay-button';

/** The wallets a buyer pays on the provider's own page, rather than in ours. */
export const WALLETS: readonly PaymentProviderId[] = ['KHALTI', 'ESEWA'];

type WalletConfirmation = Extract<PaymentConfirmation, { provider: 'KHALTI' | 'ESEWA' }>;

/**
 * Off to the wallet's page: Khalti's by its link, eSewa's by posting the signed form, which is the
 * only way eSewa takes one (decision 437). Either way the wallet sends the buyer back here.
 */
export function leaveFor(confirmation: WalletConfirmation): void {
  if (confirmation.provider === 'KHALTI') {
    window.location.assign(confirmation.url);
    return;
  }

  const form = document.createElement('form');

  form.method = 'POST';
  form.action = confirmation.url;

  for (const [name, value] of Object.entries(confirmation.fields)) {
    const field = document.createElement('input');

    field.type = 'hidden';
    field.name = name;
    field.value = value;
    form.append(field);
  }

  document.body.append(form);
  form.submit();
}

export type WalletChoiceProps = {
  wallets: readonly PaymentProviderId[];
  /** The amount, already formatted, because the server decided it. */
  total: string;
  /** Starts a payment through the wallet and leaves for its page. False if it couldn't start. */
  onChoose: (wallet: PaymentProviderId) => Promise<boolean>;
  /** Why the last try didn't work, shown just above the button, where the buyer is. */
  problem?: string | null;
};

function isWallet(value: string): value is PaymentProviderId {
  return (WALLETS as readonly string[]).includes(value);
}

/**
 * Nepal's wallets as a choice and one Pay button (decision 864), the first one chosen already
 * (decision 437). Nothing is asked of a wallet until the buyer presses Pay, so choosing one never
 * leaves a payment open with another. The button stays busy once the payment has started, because
 * the page is about to go. Names only, never a wallet's logo (decision 583).
 */
export function WalletChoice({ wallets, total, onChoose, problem = null }: WalletChoiceProps) {
  const t = useTranslations('checkout.pay');
  const [chosen, setChosen] = useState<PaymentProviderId | undefined>(wallets[0]);
  const [isStarting, setIsStarting] = useState(false);
  const name = chosen ? PAYMENT_PROVIDER_NAMES[chosen] : '';

  async function pay() {
    if (!chosen) {
      return;
    }

    setIsStarting(true);

    if (!(await onChoose(chosen))) {
      setIsStarting(false);
    }
  }

  return (
    <Form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        void pay();
      }}
    >
      {/* One wallet is no choice, so the button alone names it. */}
      {wallets.length > 1 && (
        <RadioGroup
          className="grid grid-cols-2 gap-2"
          isDisabled={isStarting}
          value={chosen ?? null}
          onChange={(value) => {
            if (isWallet(value)) {
              setChosen(value);
            }
          }}
        >
          <Label className="col-span-2">{t('payWithLabel')}</Label>
          {wallets.map((wallet) => (
            <Radio key={wallet} className="mt-0" value={wallet}>
              <Radio.Content className={RADIO_CARD}>
                <Radio.Control>
                  <Radio.Indicator />
                </Radio.Control>
                <span className="font-medium">{PAYMENT_PROVIDER_NAMES[wallet]}</span>
              </Radio.Content>
            </Radio>
          ))}
        </RadioGroup>
      )}
      <Paragraph size="sm" className="text-muted">
        {t('walletIntro', { names: name })}
      </Paragraph>
      {problem && <Problem message={problem} />}
      {/* Named for the wallet it will try, even after a failure: the problem above says what failed. */}
      <PayButton
        hasFailed={false}
        isPaying={isStarting}
        isReady={chosen !== undefined}
        total={total}
        wallet={name}
      />
      <Paragraph size="sm" className="flex items-center justify-center gap-1.5 text-muted">
        <LockFill aria-hidden className="size-3.5" />
        {t('walletSecure', { names: name })}
      </Paragraph>
    </Form>
  );
}
