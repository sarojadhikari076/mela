'use client';

import { Plus } from '@gravity-ui/icons';
import { Button, Heading, Paragraph } from '@heroui/react';
import { bookingPaymentsControllerConfirm } from '@mela/api-client';
import {
  languageOf,
  type BookingMoney,
  type BookingTerms,
  type CurrencyCode,
  type Language,
} from '@mela/contracts';
import { StatusChip } from '@mela/ui';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';

import { adDay, bsDate } from '../../lib/booking-format';
import { moneyIn } from '../../lib/booking-money-format';
import { browserApi } from '../../lib/browser/browser-api';
import { ConfirmDialog } from '../../shared/confirm-dialog';
import { useVenueCall } from '../../shared/forms/venue-sheet';
import { Panel } from '../../shared/panel';

import type { Amount, Open } from './money-panel-types';
import { MoneySummary } from './money-summary';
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
  /**
   * A cancelled booking takes no more money: no schedule, nothing still due, and what was paid
   * stays with its receipts. The settlement above the panel says what was kept and refunded.
   */
  isCancelled: boolean;
  /** Finance, owners and admins take money (decision 671). */
  canTake: boolean;
  /** Cancelled by the terms: the settlement beside it says what was paid and is owed (823). */
  isSettled: boolean;
  /** Whether taking money starts here, or in the page's header once the family agreed (823). */
  recordsHere: boolean;
  /** Whoever writes bookings agrees the schedule. */
  canSchedule: boolean;
};

/**
 * A booking's money (doc 22, P1f): what is due and paid, the schedule, and every payment with its
 * receipt. Phone first. Money recorded and not yet seen is shown apart, and only a cashier's
 * "money seen" issues the receipt (decision 724).
 */
export function BookingMoneyPanel(props: BookingMoneyPanelProps) {
  const { money, canTake, isCancelled, isSettled, recordsHere } = props;
  const t = useTranslations('money');
  const language = languageOf(useLocale());
  const [open, setOpen] = useState<Open>(null);
  const amount: Amount = (minor) => moneyIn(minor, money.currency, language);

  return (
    <Panel
      action={
        canTake &&
        recordsHere &&
        !isCancelled && (
          <Button
            size="sm"
            variant="secondary"
            onPress={() => {
              setOpen({ kind: 'record' });
            }}
          >
            <Plus aria-hidden />
            {t('panel.record')}
          </Button>
        )
      }
      description={
        isSettled ? undefined : t(isCancelled ? 'panel.cancelledDescription' : 'panel.description')
      }
      title={t(isSettled ? 'panel.payments' : 'panel.title')}
    >
      {!isSettled && <MoneySummary amount={amount} isCancelled={isCancelled} money={money} />}
      <ScheduleSection {...props} amount={amount} language={language} onOpen={setOpen} />
      {/* The API refuses money seen and voids once a booking is cancelled (decision 729). */}
      <PaymentsSection
        {...props}
        amount={amount}
        canTake={canTake && !isCancelled}
        onOpen={setOpen}
      />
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

type SectionProps = BookingMoneyPanelProps & {
  amount: Amount;
  onOpen: (open: Open) => void;
};

/**
 * What is due, and when. Once a booking is cancelled nothing more falls due, so what was still
 * owed is struck through and marked cancelled, and the schedule can't be changed (decision 823).
 */
function ScheduleSection({
  money,
  terms,
  canSchedule,
  isCompleted,
  isCancelled,
  amount,
  language,
  onOpen,
}: SectionProps & { language: Language }) {
  const t = useTranslations('money');
  const day = (date: string) => `${bsDate(date, language)} (${adDay(date, language)})`;

  if (isCancelled && money.instalments.length === 0) {
    return null;
  }

  return (
    <section className="flex flex-col gap-2">
      {/* One wrapping row: the action moves under the title only when they don't fit (905). */}
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <Heading className="min-w-0 grow text-sm font-semibold" level={3}>
          {t('panel.schedule')}
        </Heading>
        {canSchedule && terms && !isCompleted && !isCancelled && (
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
          {money.instalments.map((instalment) => {
            const isStruck = isCancelled && instalment.dueMinor > 0;

            return (
              <li key={instalment.id} className="flex flex-col gap-0.5 py-2 text-sm">
                <div className="flex items-baseline justify-between gap-3">
                  <span className="min-w-0 truncate font-medium">
                    {t(`stage.${instalment.stage}`)} · {instalment.payer}
                  </span>
                  <span
                    className={`shrink-0 font-medium tabular-nums ${isStruck ? 'text-muted line-through' : ''}`}
                  >
                    {amount(instalment.amountMinor)}
                  </span>
                </div>
                {/* The date wraps whole; the state moves under it, at the right, only if needed. */}
                <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs text-muted">
                  <span className="min-w-0">
                    {t('panel.dueOn', { date: day(instalment.dueOn) })}
                  </span>
                  <span className="ml-auto">
                    {isStruck ? (
                      <StatusChip tone="neutral">{t('panel.cancelled')}</StatusChip>
                    ) : (
                      <InstalmentState amount={amount} instalment={instalment} />
                    )}
                  </span>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

type InstalmentStateProps = {
  instalment: BookingMoney['instalments'][number];
  amount: Amount;
};

/** Paid, part paid, overdue or not yet paid, in a word under the amount. */
function InstalmentState({ instalment, amount }: InstalmentStateProps) {
  const t = useTranslations('money.panel');

  if (instalment.dueMinor === 0) {
    return <span className="shrink-0 text-success">{t('instalmentPaid')}</span>;
  }

  if (instalment.overdue) {
    return (
      <span className="shrink-0 font-medium text-danger tabular-nums">
        {t('overdue')} {amount(instalment.dueMinor)}
      </span>
    );
  }

  return (
    <span className="shrink-0 tabular-nums">
      {instalment.paidMinor > 0
        ? t('partPaid', { paid: amount(instalment.paidMinor) })
        : t('notPaid')}
    </span>
  );
}

function PaymentsSection({ money, canTake, venueName, isSettled, amount, onOpen }: SectionProps) {
  const t = useTranslations('money.panel');

  return (
    <section className="flex flex-col gap-2">
      {/* Under the panel's own "Payments" title once settled, it needs no heading of its own. */}
      {!isSettled && (
        <Heading className="text-sm font-semibold" level={3}>
          {t('payments')}
        </Heading>
      )}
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
