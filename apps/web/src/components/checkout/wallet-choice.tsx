'use client';

import { LockFill } from '@gravity-ui/icons';
import { Button, Paragraph } from '@heroui/react';
import {
  PAYMENT_PROVIDER_NAMES,
  type PaymentConfirmation,
  type PaymentProviderId,
} from '@mela/contracts';
import { Problem } from '@mela/ui';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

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
  /** Why the last try didn't work, shown just above the buttons, where the buyer is. */
  problem?: string | null;
};

/**
 * Nepal's wallets side by side, first one first (decision 437). Nothing is asked of a wallet until
 * the buyer picks it, so choosing one never leaves a payment open with another. The button stays
 * busy once the payment has started, because the page is about to go.
 */
export function WalletChoice({ wallets, total, onChoose, problem = null }: WalletChoiceProps) {
  const t = useTranslations('checkout.pay');
  const [chosen, setChosen] = useState<PaymentProviderId | null>(null);
  const names = wallets.map((wallet) => PAYMENT_PROVIDER_NAMES[wallet]).join(t('or'));

  async function choose(wallet: PaymentProviderId) {
    setChosen(wallet);

    if (!(await onChoose(wallet))) {
      setChosen(null);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <Paragraph size="sm">{t('walletIntro', { names })}</Paragraph>
      {problem && <Problem message={problem} />}
      {wallets.map((wallet, index) => (
        <Button
          key={wallet}
          fullWidth
          isDisabled={chosen !== null && chosen !== wallet}
          isPending={chosen === wallet}
          size="lg"
          variant={index === 0 ? 'primary' : 'secondary'}
          onPress={() => void choose(wallet)}
        >
          {t('payWith', { total, wallet: PAYMENT_PROVIDER_NAMES[wallet] })}
        </Button>
      ))}
      <Paragraph size="sm" className="flex items-center justify-center gap-1.5 text-muted">
        <LockFill aria-hidden className="size-3.5" />
        {t('walletSecure', { names })}
      </Paragraph>
    </div>
  );
}
