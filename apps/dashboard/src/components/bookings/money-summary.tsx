'use client';

import { Label, ProgressBar } from '@heroui/react';
import type { BookingMoney } from '@mela/contracts';
import { StatusChip } from '@mela/ui';
import { useTranslations } from 'next-intl';

import type { Amount } from './money-panel-types';

export type MoneySummaryProps = { money: BookingMoney; amount: Amount; isCancelled: boolean };

/**
 * The booking's money as the rail leads with it (decision 823): the total large, what is paid and
 * still due under it, a bar of how much is paid, then chips for where it stands. A cancelled
 * booking says only what was paid; its settlement says the rest.
 */
export function MoneySummary({ money, amount, isCancelled }: MoneySummaryProps) {
  const t = useTranslations('money.panel');
  const total = money.totalMinor;
  const share = total !== null && total > 0 ? Math.min(money.paidMinor / total, 1) : null;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-0.5">
        <span className="text-xl font-semibold tabular-nums">
          {total === null ? amount(money.paidMinor) : amount(total)}
          <span className="ms-1.5 text-sm font-normal text-muted">
            {t(total === null ? 'paid' : 'total')}
          </span>
        </span>
        {total !== null && (
          <span className="text-sm text-muted tabular-nums">
            {t('paid')} {amount(money.paidMinor)}
            {!isCancelled && ` · ${t('due')} ${amount(money.dueMinor)}`}
          </span>
        )}
      </div>
      {share !== null && !isCancelled && (
        <ProgressBar aria-label={t('paidShare')} maxValue={1} value={share}>
          <Label className="sr-only">{t('paidShare')}</Label>
          <ProgressBar.Output className="text-xs text-muted" />
          <ProgressBar.Track>
            <ProgressBar.Fill />
          </ProgressBar.Track>
        </ProgressBar>
      )}
      <MoneyChips amount={amount} isCancelled={isCancelled} money={money} />
    </div>
  );
}

/** Where the money stands: the advance, anything overdue, paid over or waiting to be seen. */
function MoneyChips({ money, amount, isCancelled }: MoneySummaryProps) {
  const t = useTranslations('money.panel');
  const isLive = !isCancelled;
  const chips = [
    money.totalMinor !== null &&
      isLive && {
        tone: money.advanceCovered ? ('live' as const) : ('attention' as const),
        text: t(money.advanceCovered ? 'advanceCovered' : 'advanceOpen'),
      },
    money.overdueMinor > 0 &&
      isLive && { tone: 'problem' as const, text: `${t('overdue')} ${amount(money.overdueMinor)}` },
    money.overpaidMinor > 0 && {
      tone: 'attention' as const,
      text: `${t('overpaid')} ${amount(money.overpaidMinor)}`,
    },
    money.waitingMinor > 0 && {
      tone: 'attention' as const,
      text: `${t('waiting')} ${amount(money.waitingMinor)}`,
    },
  ].filter((chip) => chip !== false);

  return chips.length === 0 ? null : (
    <div className="flex flex-wrap gap-2">
      {chips.map(({ tone, text }) => (
        <StatusChip key={text} tone={tone}>
          {text}
        </StatusChip>
      ))}
    </div>
  );
}
