'use client';

import { Chip } from '@heroui/react';
import type { BookingMoney } from '@mela/contracts';
import { useTranslations } from 'next-intl';

import type { Amount } from './money-panel-types';

export type MoneySummaryProps = { money: BookingMoney; amount: Amount; isCancelled: boolean };

/** The booking's figures and the chips that say where its money stands. */
export function MoneySummary({ money, amount, isCancelled }: MoneySummaryProps) {
  const t = useTranslations('money.panel');
  const figures = [
    { label: t('total'), value: money.totalMinor === null ? '–' : amount(money.totalMinor) },
    { label: t('paid'), value: amount(money.paidMinor) },
    ...(isCancelled ? [] : [{ label: t('due'), value: amount(money.dueMinor) }]),
  ];

  return (
    <div className="flex flex-col gap-3">
      {/* A row a figure on a phone, where a lakh in three columns runs together; columns above. */}
      <dl className="flex flex-col gap-1 sm:grid sm:grid-cols-3 sm:gap-3">
        {figures.map(({ label, value }) => (
          <div key={label} className="flex items-baseline justify-between gap-3 sm:flex-col">
            <dt className="text-xs text-muted">{label}</dt>
            <dd className="text-base font-semibold tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
      <div className="flex flex-wrap gap-2">
        {money.totalMinor !== null && !isCancelled && (
          <Chip color={money.advanceCovered ? 'success' : 'warning'} size="sm" variant="soft">
            {t(money.advanceCovered ? 'advanceCovered' : 'advanceOpen')}
          </Chip>
        )}
        {money.overdueMinor > 0 && !isCancelled && (
          <Chip color="danger" size="sm" variant="soft">
            {t('overdue')} {amount(money.overdueMinor)}
          </Chip>
        )}
        {money.overpaidMinor > 0 && (
          <Chip color="accent" size="sm" variant="soft">
            {t('overpaid')} {amount(money.overpaidMinor)}
          </Chip>
        )}
        {money.waitingMinor > 0 && (
          <Chip color="warning" size="sm" variant="soft">
            {t('waiting')} {amount(money.waitingMinor)}
          </Chip>
        )}
      </div>
    </div>
  );
}
