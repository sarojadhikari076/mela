'use client';

import { ArrowUpFromLine } from '@gravity-ui/icons';
import { Button, Description, Input, Label, Paragraph, TextField, toast } from '@heroui/react';
import { attempt, payoutsControllerRequest } from '@mela/api-client';
import { createRequestKeys, minorToDecimal, type LedgerBalance } from '@mela/contracts';
import { formatMoney } from '@mela/i18n';
import { parseAmount } from '@mela/pricing';
import { ConfirmSheet, Problem } from '@mela/ui';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { browserApi } from '../../lib/browser/browser-api';
import { useProblem } from '../../lib/browser/use-problem';

const newKeys = () => createRequestKeys(() => crypto.randomUUID());

export type RequestPayoutProps = {
  organizationId: string;
  available: LedgerBalance['available'];
  /** Where it goes: the account on the approved check. */
  bankName: string;
  accountNumberLast4: string;
};

/**
 * The owner asks for what is available, or part of it, to be paid to the checked bank account
 * (decision 466). The server decides what is available and refuses more; this only asks. The key
 * follows the amount (decision 1057), so a double tap, or a retry after a lost answer, asks for one
 * payout, and an edited amount is a new request.
 */
export function RequestPayout({
  organizationId,
  available,
  bankName,
  accountNumberLast4,
}: RequestPayoutProps) {
  const t = useTranslations('payouts.bank');
  const router = useRouter();
  const sayProblem = useProblem();
  const [isOpen, setIsOpen] = useState(false);
  const [keyFor, setKeyFor] = useState(newKeys);
  const [typed, setTyped] = useState(minorToDecimal(available.amountMinor));
  const [isBusy, setIsBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const amountMinor = parseAmount(typed);
  const isValid = amountMinor !== null && amountMinor > 0 && amountMinor <= available.amountMinor;
  const amount = formatMoney({
    amountMinor: isValid ? amountMinor : 0,
    currency: available.currency,
  });

  async function ask() {
    if (!isValid) {
      return;
    }

    setIsBusy(true);

    const result = await attempt(() =>
      payoutsControllerRequest({
        client: browserApi,
        path: { orgId: organizationId },
        body: {
          clientKey: keyFor({ currency: available.currency, amountMinor }),
          currency: available.currency,
          amountMinor,
        },
      }),
    );

    setIsBusy(false);

    if (!result.ok) {
      setProblem(sayProblem(result));

      return;
    }

    setIsOpen(false);
    toast.success(t('asked'));
    router.refresh();
  }

  return (
    <>
      <Button
        onPress={() => {
          setTyped(minorToDecimal(available.amountMinor));
          // Each time the sheet opens is a new request: the last one's amount may be asked again.
          setKeyFor(newKeys);
          setProblem(null);
          setIsOpen(true);
        }}
      >
        <ArrowUpFromLine aria-hidden />
        {t('ask')}
      </Button>
      {isOpen && (
        <ConfirmSheet
          cancel={t('keep')}
          confirm={t('confirm', { amount })}
          isConfirmDisabled={!isValid}
          isPending={isBusy}
          status="accent"
          title={t('askTitle')}
          onClose={() => {
            setIsOpen(false);
          }}
          onConfirm={() => {
            void ask();
          }}
        >
          <Paragraph size="sm">
            {t('askBody', { bank: bankName, last4: accountNumberLast4 })}
          </Paragraph>
          <TextField
            fullWidth
            isInvalid={typed !== '' && !isValid}
            value={typed}
            onChange={setTyped}
          >
            <Label>{t('amount')}</Label>
            <Input inputMode="decimal" />
            <Description>{t('amountHint', { most: formatMoney(available) })}</Description>
          </TextField>
          {problem && <Problem message={problem} />}
        </ConfirmSheet>
      )}
    </>
  );
}
