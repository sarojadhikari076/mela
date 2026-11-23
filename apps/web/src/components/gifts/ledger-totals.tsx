'use client';

import { Heading, Paragraph } from '@heroui/react';
import type { GiftLedger } from '@mela/contracts';
import { useTranslations } from 'next-intl';

import { useRupees } from './gift-words';

export type LedgerTotalsProps = { ledger: GiftLedger };

/** The total, then cash and QR side by side, then how many households and what else (moment 5). */
export function LedgerTotals({ ledger }: LedgerTotalsProps) {
  const t = useTranslations('gifts.ledger');
  const rupees = useRupees(ledger.currency);
  const { totals } = ledger;

  return (
    <section
      aria-labelledby="ledger-totals"
      className="flex flex-col gap-3 rounded-2xl border border-separator p-4"
    >
      <Heading className="sr-only" id="ledger-totals" level={2}>
        {t('totals')}
      </Heading>
      <div className="flex flex-col gap-1">
        <span className="text-sm text-muted">{t('total')}</span>
        <span className="text-3xl font-semibold tabular-nums">{rupees(totals.totalMinor)}</span>
      </div>
      <dl className="grid grid-cols-2 gap-3 text-sm">
        <div className="flex flex-col rounded-xl bg-default p-3">
          <dt className="text-muted">{t('cash')}</dt>
          <dd className="text-lg font-semibold tabular-nums">{rupees(totals.cashMinor)}</dd>
        </div>
        <div className="flex flex-col rounded-xl bg-default p-3">
          <dt className="text-muted">{t('qr')}</dt>
          <dd className="text-lg font-semibold tabular-nums">{rupees(totals.qrMinor)}</dd>
        </div>
      </dl>
      <Paragraph className="text-muted" size="sm">
        {t('counts', { households: totals.households, goods: totals.goods, struck: totals.struck })}
      </Paragraph>
    </section>
  );
}
