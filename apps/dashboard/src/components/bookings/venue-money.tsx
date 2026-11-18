import { Chip, Paragraph } from '@heroui/react';
import type { Language, MoneyDue, PaymentMethod, TakingsView } from '@mela/contracts';
import { PAYMENT_METHODS } from '@mela/contracts';
import { StatusChip } from '@mela/ui';
import Link from 'next/link';
import { useTranslations } from 'next-intl';

import { adDay, bsDate } from '../../lib/booking-format';
import { moneyIn } from '../../lib/booking-money-format';
import { Panel } from '../../shared/panel';

type Takings = TakingsView['total'];

export type TakingsListProps = { takings: TakingsView; language: Language };

/**
 * Today's takings by cashier (decision 724): what each one confirmed, by method, to count the till
 * and the venue's account against, with what is waiting to be seen and what was voided apart.
 */
export function TakingsList({ takings, language }: TakingsListProps) {
  const t = useTranslations('money');
  const amount = (minor: number) => moneyIn(minor, takings.currency, language);
  const day = `${bsDate(takings.from, language)} (${adDay(takings.from, language)})`;

  return (
    <Panel title={t('page.takingsToday', { date: day })}>
      {takings.cashiers.length === 0 ? (
        <Paragraph className="text-muted" size="sm">
          {t('page.takingsEmpty')}
        </Paragraph>
      ) : (
        <ul className="flex flex-col divide-y divide-separator">
          {takings.cashiers.map((cashier) => (
            <TakingsRow
              key={cashier.cashierId}
              amount={amount}
              name={cashier.cashierName}
              takings={cashier}
            />
          ))}
          <TakingsRow amount={amount} isTotal name={t('page.everyone')} takings={takings.total} />
        </ul>
      )}
    </Panel>
  );
}

type TakingsRowProps = {
  name: string;
  takings: Takings;
  amount: (minor: number) => string;
  isTotal?: boolean;
};

function TakingsRow({ name, takings, amount, isTotal = false }: TakingsRowProps) {
  const t = useTranslations('money');
  const methods = PAYMENT_METHODS.filter((method: PaymentMethod) => takings.byMethod[method] > 0);

  return (
    <li className={`flex flex-col gap-1 py-3 ${isTotal ? 'font-semibold' : ''}`}>
      <div className="flex items-center justify-between gap-3">
        <span>{name}</span>
        <span className="tabular-nums">{amount(takings.confirmedMinor)}</span>
      </div>
      <span className="text-xs font-normal text-muted">
        {methods
          .map((method) => `${t(`method.${method}`)} ${amount(takings.byMethod[method])}`)
          .join(' · ')}
      </span>
      <div className="flex flex-wrap gap-2">
        {takings.waitingCount > 0 && (
          <StatusChip tone="attention">
            {t('page.waiting')} {amount(takings.waitingMinor)}
          </StatusChip>
        )}
        {takings.voidedCount > 0 && (
          <Chip size="sm" variant="soft">
            {t('page.voided')} {amount(takings.voidedMinor)}
          </Chip>
        )}
      </div>
    </li>
  );
}

export type MoneyDueListProps = { due: MoneyDue; language: Language };

/** What bookings owe on instalments due in the week ahead, overdue shown first (decision 726). */
export function MoneyDueList({ due, language }: MoneyDueListProps) {
  const t = useTranslations('money.page');
  const amount = (minor: number) => moneyIn(minor, due.currency, language);
  const day = (date: string) => `${bsDate(date, language)} (${adDay(date, language)})`;
  const bookings = due.bookings.toSorted((a, b) => b.overdueMinor - a.overdueMinor);

  return (
    <Panel description={amount(due.dueByMinor)} title={t('dueBy', { date: day(due.by) })}>
      {bookings.length === 0 ? (
        <Paragraph className="text-muted" size="sm">
          {t('dueEmpty')}
        </Paragraph>
      ) : (
        <ul className="flex flex-col divide-y divide-separator">
          {bookings.map((booking) => (
            <li
              key={booking.bookingId}
              className="flex items-start justify-between gap-3 py-3 text-sm"
            >
              <div className="flex min-w-0 flex-col">
                <Link
                  className="font-medium text-link"
                  href={`/venue/bookings/${booking.bookingId}`}
                >
                  {booking.familyName}
                </Link>
                <span className="text-xs text-muted">
                  {t('function', { date: day(booking.date) })}
                </span>
                {booking.nextDueOn && (
                  <span className="text-xs text-muted">
                    {t('next', { date: day(booking.nextDueOn) })}
                  </span>
                )}
              </div>
              <div className="flex flex-col items-end gap-1">
                <span className="font-semibold tabular-nums">{amount(booking.dueByMinor)}</span>
                {booking.overdueMinor > 0 && (
                  <StatusChip tone="problem">
                    {t('overdue', { amount: amount(booking.overdueMinor) })}
                  </StatusChip>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
