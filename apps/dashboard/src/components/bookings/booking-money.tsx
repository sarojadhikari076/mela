'use client';

import { Plus } from '@gravity-ui/icons';
import { Button, Chip, Heading, Paragraph } from '@heroui/react';
import { bookingPaymentsControllerConfirm } from '@mela/api-client';
import {
  languageOf,
  type BookingMoney,
  type BookingTerms,
  type CurrencyCode,
  type Language,
} from '@mela/contracts';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';

import { adDay, bsDate } from '../../lib/booking-format';
import { moneyIn } from '../../lib/booking-money-format';
import { browserApi } from '../../lib/browser/browser-api';
import { ConfirmDialog } from '../../shared/confirm-dialog';
import { useVenueCall } from '../../shared/forms/venue-sheet';
import { Panel } from '../../shared/panel';

import type { Amount, Open } from './money-panel-types';
import { PaymentRow } from './payment-row';
import { RecordPaymentSheet, VoidPaymentSheet, type BookingPath } from './payment-sheets';
import { ScheduleSheet } from './schedule-sheet';

type Terms = Pick<BookingTerms, 'advanceBp' | 'balanceDueDays'>;

export type BookingMoneyPanelProps = {
  path: BookingPath;
  money: BookingMoney;
  familyName: string;
  venueName: string;
  terms: Terms | null;
  /** The accepted quote's total, which the schedule keeps, or null before one (P1e). */
  quotedTotalMinor: number | null;
  /** A completed function's schedule stays as it was. */
  isCompleted: boolean;
  /** Finance, owners and admins take money (decision 671). */
  canTake: boolean;
  /** Whoever writes bookings agrees the schedule. */
  canSchedule: boolean;
};

/**
 * A booking's money (doc 22, P1f): what is due and paid, the schedule, and every payment with its
 * receipt. Phone first. Money recorded and not yet seen is shown apart, and only a cashier's
 * "money seen" issues the receipt (decision 724).
 */
export function BookingMoneyPanel(props: BookingMoneyPanelProps) {
  const { money, canTake } = props;
  const t = useTranslations('money');
  const language = languageOf(useLocale());
  const [open, setOpen] = useState<Open>(null);
  const amount: Amount = (minor) => moneyIn(minor, money.currency, language);

  return (
    <Panel
      action={
        canTake && (
          <Button
            size="sm"
            onPress={() => {
              setOpen({ kind: 'record' });
            }}
          >
            <Plus aria-hidden />
            {t('panel.record')}
          </Button>
        )
      }
      description={t('panel.description')}
      title={t('panel.title')}
    >
      <MoneySummary amount={amount} money={money} />
      <ScheduleSection {...props} amount={amount} language={language} onOpen={setOpen} />
      <PaymentsSection {...props} amount={amount} onOpen={setOpen} />
      <MoneySheets
        {...props}
        open={open}
        onClose={() => {
          setOpen(null);
        }}
      />
    </Panel>
  );
}

type MoneySummaryProps = { money: BookingMoney; amount: Amount };

function MoneySummary({ money, amount }: MoneySummaryProps) {
  const t = useTranslations('money.panel');
  const figures = [
    { label: t('total'), value: money.totalMinor === null ? '–' : amount(money.totalMinor) },
    { label: t('paid'), value: amount(money.paidMinor) },
    { label: t('due'), value: amount(money.dueMinor) },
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
        {money.totalMinor !== null && (
          <Chip color={money.advanceCovered ? 'success' : 'warning'} size="sm" variant="soft">
            {t(money.advanceCovered ? 'advanceCovered' : 'advanceOpen')}
          </Chip>
        )}
        {money.overdueMinor > 0 && (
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

type SectionProps = BookingMoneyPanelProps & {
  amount: Amount;
  onOpen: (open: Open) => void;
};

function ScheduleSection({
  money,
  terms,
  canSchedule,
  isCompleted,
  amount,
  language,
  onOpen,
}: SectionProps & { language: Language }) {
  const t = useTranslations('money');
  const day = (date: string) => `${bsDate(date, language)} (${adDay(date, language)})`;

  return (
    <section className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <Heading className="text-sm font-semibold" level={3}>
          {t('panel.schedule')}
        </Heading>
        {canSchedule && terms && !isCompleted && (
          <Button
            size="sm"
            variant="secondary"
            onPress={() => {
              onOpen({ kind: 'schedule' });
            }}
          >
            {t(money.totalMinor === null ? 'panel.setSchedule' : 'panel.changeSchedule')}
          </Button>
        )}
      </div>
      {money.instalments.length === 0 ? (
        <Paragraph className="text-muted" size="sm">
          {t('panel.noSchedule')}
        </Paragraph>
      ) : (
        <ul className="flex flex-col divide-y divide-separator">
          {money.instalments.map((instalment) => (
            <li
              key={instalment.id}
              className="flex items-center justify-between gap-3 py-2 text-sm"
            >
              <div className="flex min-w-0 flex-col">
                <span className="font-medium">
                  {t(`stage.${instalment.stage}`)} · {instalment.payer}
                </span>
                <span className="text-xs text-muted">
                  {t('panel.dueOn', { date: day(instalment.dueOn) })}
                </span>
              </div>
              <div className="flex flex-col items-end">
                <span className={instalment.overdue ? 'font-medium text-danger' : 'font-medium'}>
                  {amount(instalment.dueMinor)}
                </span>
                <span className="text-xs text-muted">
                  {t('panel.paidOf', {
                    paid: amount(instalment.paidMinor),
                    amount: amount(instalment.amountMinor),
                  })}
                </span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function PaymentsSection({ money, canTake, venueName, amount, onOpen }: SectionProps) {
  const t = useTranslations('money.panel');

  return (
    <section className="flex flex-col gap-2">
      <Heading className="text-sm font-semibold" level={3}>
        {t('payments')}
      </Heading>
      {money.payments.length === 0 ? (
        <Paragraph className="text-muted" size="sm">
          {t('paymentsEmpty')}
        </Paragraph>
      ) : (
        <ul className="flex flex-col divide-y divide-separator">
          {money.payments.map((payment) => (
            <PaymentRow
              key={payment.id}
              amount={amount}
              canTake={canTake}
              payment={payment}
              venueName={venueName}
              onOpen={onOpen}
            />
          ))}
        </ul>
      )}
    </section>
  );
}

type MoneySheetsProps = BookingMoneyPanelProps & { open: Open; onClose: () => void };

/** Whichever sheet is open: record, schedule, void, or the "money seen" question. */
/** Each payer's share of the schedule, in basis points, rounded to make the whole on the first. */
function payersOf(money: BookingMoney): { name: string; shareBp: number }[] {
  const total = money.instalments.reduce((sum, { amountMinor }) => sum + amountMinor, 0);
  const byPayer = new Map<string, number>();

  for (const { payer, amountMinor } of money.instalments) {
    byPayer.set(payer, (byPayer.get(payer) ?? 0) + amountMinor);
  }

  const payers = [...byPayer].map(([name, amount]) => ({
    name,
    shareBp: total === 0 ? 0 : Math.round((amount * 10_000) / total),
  }));
  const [first] = payers;

  if (first) {
    first.shareBp += 10_000 - payers.reduce((sum, { shareBp }) => sum + shareBp, 0);
  }

  return payers;
}

function MoneySheets({
  path,
  money,
  familyName,
  terms,
  quotedTotalMinor,
  open,
  onClose,
}: MoneySheetsProps) {
  const t = useTranslations('money.confirm');
  const call = useVenueCall();
  const currency = money.currency as CurrencyCode;

  if (open?.kind === 'record') {
    return (
      <RecordPaymentSheet
        currency={currency}
        path={path}
        payer={money.instalments[0]?.payer ?? familyName}
        onClose={onClose}
      />
    );
  }

  if (open?.kind === 'schedule' && terms) {
    return (
      <ScheduleSheet
        currency={currency}
        familyName={familyName}
        path={path}
        payers={payersOf(money)}
        quotedTotalMinor={quotedTotalMinor}
        terms={terms}
        totalMinor={money.totalMinor}
        onClose={onClose}
      />
    );
  }

  if (open?.kind === 'void') {
    return <VoidPaymentSheet path={path} paymentId={open.paymentId} onClose={onClose} />;
  }

  if (open?.kind === 'see') {
    return (
      <ConfirmDialog
        body={t('body')}
        confirm={t('confirm')}
        status="accent"
        title={t('title')}
        onClose={onClose}
        onConfirm={() =>
          call(() =>
            bookingPaymentsControllerConfirm({
              client: browserApi,
              path: { ...path, paymentId: open.paymentId },
              body: { venueBillNumber: null },
            }),
          )
        }
      />
    );
  }

  return null;
}
