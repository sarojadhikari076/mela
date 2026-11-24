import { attempt, payoutsControllerCancel } from '@mela/api-client';
import {
  roleCan,
  type BankPayout,
  type CurrencyCode,
  type LedgerBalance,
  type LedgerSummary,
  type OrganizationRole,
  type SalesSummary,
} from '@mela/contracts';
import { formatMoney } from '@mela/i18n';
import { usePull } from '@mela/native/pull';
import { useToast } from '@mela/native/toast';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslations } from 'use-intl';

import { useProblem } from '../../shared/problem';
import { ask } from '../../shared/running-change';
import { api } from '../../shared/session';
import { TabHeader } from '../../shared/tab-header';

import { BankPayouts, type PayoutBlock } from './bank-payouts';
import {
  financeKey,
  ledgerQuery,
  payoutCheckQuery,
  payoutsQuery,
  salesQuery,
} from './finance-query';
import { FinanceScreen } from './finance-screen';

export type OrganiserMoneyProps = {
  organizationId: string;
  role: OrganizationRole;
  /** The organisation's own, which Nepal's entertainment tax is for (decision 469). */
  ownCurrency: CurrencyCode;
  timeZone: string;
};

type BankProps = {
  organizationId: string;
  isOwner: boolean;
  balance: LedgerBalance;
  timeZone: string;
};

/** Why the owner can't ask for a payout now, if anything: their role, Mela's check, the money. */
function blockOf(isOwner: boolean, canBePaid: boolean, balance: LedgerBalance): PayoutBlock {
  if (!isOwner) {
    return 'ownerOnly';
  }

  if (!canBePaid) {
    return 'needsCheck';
  }

  return balance.available.amountMinor > 0 ? null : 'nothingAvailable';
}

/** Payouts to the bank of a rupee balance, which only Mela pays out (decision 427). */
function Bank({ organizationId, isOwner, balance, timeZone }: BankProps) {
  const t = useTranslations('finance.bank');
  const router = useRouter();
  const { toast } = useToast();
  const sayProblem = useProblem();
  const queryClient = useQueryClient();
  const payouts = useQuery(payoutsQuery(organizationId));
  const check = useQuery({ ...payoutCheckQuery(organizationId), enabled: isOwner });

  const takeBack = (payout: BankPayout) => {
    const amount = formatMoney(payout.amount);

    ask(
      {
        title: t('cancelTitle', { amount }),
        body: t('cancelBody'),
        confirm: t('cancelConfirm'),
        cancel: t('keep'),
      },
      () => {
        void (async () => {
          const result = await attempt(() =>
            payoutsControllerCancel({
              client: api,
              path: { orgId: organizationId, payoutId: payout.id },
            }),
          );

          toast.show(
            result.ok
              ? { variant: 'success', label: t('cancelled') }
              : { variant: 'danger', label: sayProblem(result) },
          );
          await queryClient.invalidateQueries({ queryKey: financeKey(organizationId) });
        })();
      },
    );
  };

  return (
    <BankPayouts
      blocked={blockOf(isOwner, check.data?.canBePaid === true, balance)}
      canTakeBack={isOwner}
      onAsk={() => {
        router.push({ pathname: '/payout', params: { currency: balance.currency } });
      }}
      onTakeBack={takeBack}
      payouts={payouts.data}
      timeZone={timeZone}
    />
  );
}

/** Every currency there's money in, sold or owed, so either can be chosen. */
function currenciesOf(
  sales: SalesSummary | undefined,
  ledger: LedgerSummary | undefined,
): CurrencyCode[] {
  return [
    ...new Set([
      ...(sales?.currencies ?? []),
      ...(ledger?.currencies.map((position) => position.currency) ?? []),
    ]),
  ];
}

/**
 * The Money tab of an organisation that sells tickets (doc 23's M5): what buyers paid, then for
 * the roles that see payouts what Mela owes it, the bank's payouts in rupees, the statement and
 * Nepal's entertainment tax. A venue's Money tab is its takings instead (decision 999).
 */
export function OrganiserMoney({
  organizationId,
  role,
  ownCurrency,
  timeZone,
}: OrganiserMoneyProps) {
  const t = useTranslations('finance');
  const router = useRouter();
  const [currency, setCurrency] = useState<CurrencyCode | null>(null);
  const seesPayouts = roleCan(role, 'read', 'PayoutAccount');
  // Another currency keeps the last figures on screen until its own arrive (decision 1015).
  const sales = useQuery({
    ...salesQuery(organizationId, currency),
    placeholderData: keepPreviousData,
  });
  const ledger = useQuery({ ...ledgerQuery(organizationId), enabled: seesPayouts });
  const pull = usePull(() => Promise.all([sales.refetch(), ledger.refetch()]));
  const chosen = currency ?? sales.data?.currency ?? ownCurrency;
  const balance = ledger.data
    ? (ledger.data.currencies.find((position) => position.currency === chosen) ?? null)
    : undefined;
  const currencies = currenciesOf(sales.data, ledger.data);

  return (
    <FinanceScreen
      balance={balance}
      bank={
        balance?.currency === 'NPR' ? (
          <Bank
            balance={balance}
            isOwner={roleCan(role, 'write', 'PayoutAccount')}
            organizationId={organizationId}
            timeZone={timeZone}
          />
        ) : null
      }
      currencies={currencies}
      currency={chosen}
      failed={sales.isError}
      header={<TabHeader title={t('title')} />}
      hold={ledger.data?.hold}
      isRefreshing={pull.isRefreshing}
      onCurrency={setCurrency}
      onRefresh={pull.onRefresh}
      onRetry={() => {
        void sales.refetch();
      }}
      onStatement={() => {
        router.push({ pathname: '/statement', params: { currency: chosen } });
      }}
      onTax={() => {
        router.push('/entertainment-tax');
      }}
      sales={sales.data}
      showsTax={seesPayouts && ownCurrency === 'NPR'}
      timeZone={timeZone}
    />
  );
}
