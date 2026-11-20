'use client';

import { CircleCheck } from '@gravity-ui/icons';
import { Chip, Heading, Link, Paragraph } from '@heroui/react';
import {
  languageOf,
  toCurrencyCode,
  type FamilyInstalment,
  type FamilyMoney,
  type FamilyReceipt,
} from '@mela/contracts';
import { dateInNepal, formatMoney } from '@mela/i18n';
import { useLocale, useTranslations } from 'next-intl';

import { bsDay } from '../../lib/palace-dates';

const SECTION = 'flex flex-col gap-3 rounded-2xl border border-separator p-4';

/** Rupees as the family reads them, written whole (decision 731). */
function usePrice(currency: string) {
  const code = toCurrencyCode(currency);

  return (amountMinor: number) => formatMoney({ amountMinor, currency: code });
}

type MoneySummaryProps = { money: FamilyMoney };

/** The all-in total, what is paid, what is left, and what falls due next. */
function MoneySummary({ money }: MoneySummaryProps) {
  const t = useTranslations('family.money');
  const language = languageOf(useLocale());
  const price = usePrice(money.currency);
  const next = money.instalments.find(({ dueMinor }) => dueMinor > 0);

  return (
    <section aria-labelledby="family-money" className={SECTION}>
      <Heading className="text-lg font-semibold" id="family-money" level={2}>
        {t('title')}
      </Heading>
      <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-2 text-sm">
        <dt className="text-muted">{t('total')}</dt>
        <dd className="text-end font-medium tabular-nums">
          {money.totalMinor === null ? t('notAgreed') : price(money.totalMinor)}
        </dd>
        <dt className="text-muted">{t('paid')}</dt>
        <dd className="text-end tabular-nums">{price(money.paidMinor)}</dd>
        <dt className="font-medium">{t('due')}</dt>
        <dd className="text-end text-xl font-semibold tabular-nums">{price(money.dueMinor)}</dd>
      </dl>
      {next && (
        <Paragraph size="sm">
          {t('next', { amount: price(next.dueMinor), day: bsDay(next.dueOn, language) })}
        </Paragraph>
      )}
      {money.overdueMinor > 0 && (
        <Paragraph className="text-danger-soft-foreground" size="sm">
          {t('overdue', { amount: price(money.overdueMinor) })}
        </Paragraph>
      )}
      {money.waitingMinor > 0 && (
        <Paragraph className="text-muted" size="sm">
          {t('waiting', { amount: price(money.waitingMinor) })}
        </Paragraph>
      )}
      {money.cancellation && (
        <div className="flex flex-col gap-1 border-t border-separator pt-3">
          <Paragraph size="sm">
            {t('kept', { amount: price(money.cancellation.keptMinor) })}
          </Paragraph>
          <Paragraph size="sm">
            {t('refund', { amount: price(money.cancellation.refundMinor) })}
          </Paragraph>
        </div>
      )}
    </section>
  );
}

type ScheduleProps = { currency: string; instalments: FamilyInstalment[] };

/** Each stage by its BS day and payer, paid or with what it still owes. */
function Schedule({ currency, instalments }: ScheduleProps) {
  const t = useTranslations('family.money');
  const language = languageOf(useLocale());
  const price = usePrice(currency);

  return (
    <section aria-labelledby="family-schedule" className={SECTION}>
      <Heading className="text-lg font-semibold" id="family-schedule" level={2}>
        {t('schedule')}
      </Heading>
      <ul className="flex flex-col divide-y divide-separator text-sm">
        {instalments.map((instalment) => (
          <li
            key={`${instalment.stage}-${instalment.dueOn}-${instalment.payer}`}
            className="flex items-baseline gap-3 py-2"
          >
            <span className="grow">
              <span className="block font-medium">
                {t(`stage.${instalment.stage}`)} · {bsDay(instalment.dueOn, language)}
              </span>
              <span className="block text-muted">{instalment.payer}</span>
            </span>
            {instalment.dueMinor === 0 ? (
              <Chip color="success" size="sm" variant="soft">
                <CircleCheck aria-hidden />
                {t('paidUp')}
              </Chip>
            ) : (
              <span
                className={`tabular-nums ${instalment.overdue ? 'text-danger-soft-foreground' : ''}`}
              >
                {price(instalment.dueMinor)}
              </span>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

type ReceiptsProps = { currency: string; receipts: FamilyReceipt[] };

/** Every receipt the venue issued, each a link to the receipt itself (decision 725). */
function Receipts({ currency, receipts }: ReceiptsProps) {
  const t = useTranslations('family.money');
  const language = languageOf(useLocale());
  const price = usePrice(currency);

  return (
    <section aria-labelledby="family-receipts" className={SECTION}>
      <Heading className="text-lg font-semibold" id="family-receipts" level={2}>
        {t('receipts')}
      </Heading>
      {receipts.length === 0 ? (
        <Paragraph className="text-muted" size="sm">
          {t('noReceipts')}
        </Paragraph>
      ) : (
        <ul className="flex flex-col divide-y divide-separator text-sm">
          {receipts.map((receipt) => (
            <li key={receipt.id} className="flex items-baseline gap-3 py-2">
              <span className="grow">
                <Link className="font-medium" href={receipt.link}>
                  {t('receipt', { number: receipt.number })}
                </Link>
                <span className="block text-muted">
                  {bsDay(dateInNepal(new Date(receipt.issuedAt)), language)} ·{' '}
                  {t(`method.${receipt.method}`)} · {receipt.payer}
                </span>
              </span>
              {receipt.voided ? (
                <Chip color="danger" size="sm" variant="soft">
                  {t('voided')}
                </Chip>
              ) : (
                <span className="tabular-nums">{price(receipt.amountMinor)}</span>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export type FamilyMoneyPanelProps = { money: FamilyMoney };

/**
 * What the family has agreed, paid and still owes (P2a): the all-in total, the schedule by BS
 * date, and every receipt with its link. Money recorded but not yet seen by the venue is said
 * apart, because only money the venue has seen arrive is receipted (decision 724).
 */
export function FamilyMoneyPanel({ money }: FamilyMoneyPanelProps) {
  return (
    <>
      <MoneySummary money={money} />
      {money.instalments.length > 0 && (
        <Schedule currency={money.currency} instalments={money.instalments} />
      )}
      <Receipts currency={money.currency} receipts={money.receipts} />
    </>
  );
}
