'use client';

import { PaperPlane } from '@gravity-ui/icons';
import { buttonVariants, Paragraph, Table } from '@heroui/react';
import {
  PAYMENT_METHODS,
  type Language,
  type MoneyDue,
  type PaymentMethod,
  type TakingsView,
} from '@mela/contracts';
import { StatusChip } from '@mela/ui';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';

import { adDay, bsDate } from '../../lib/booking-format';
import { moneyIn } from '../../lib/booking-money-format';
import { familyWords } from '../../lib/family-words';
import type { TakingsRange } from '../../lib/takings-range';
import { Panel } from '../../shared/panel';

type Takings = TakingsView['total'];

export type TakingsTableProps = {
  takings: TakingsView;
  range: TakingsRange;
  language: Language;
  /** The range switch, which sits in the panel's header. */
  ranges: ReactNode;
};

/**
 * Takings by cashier over a day, a week or a month (decisions 724 and 825): what each one saw
 * arrive, a column a way of paying that was used, the total, and what is still waiting to be
 * seen, with every cashier added up on the last row. On a phone a row is a ledger line.
 */
export function TakingsTable({ takings, range, language, ranges }: TakingsTableProps) {
  const t = useTranslations('money');
  const amount = (minor: number) => moneyIn(minor, takings.currency, language);
  const day = (date: string) => `${bsDate(date, language)} (${adDay(date, language)})`;
  const methods = PAYMENT_METHODS.filter(
    (method) => method === 'CASH' || takings.total.byMethod[method] > 0,
  );
  const period =
    takings.from === takings.to
      ? day(takings.from)
      : `${bsDate(takings.from, language)} – ${bsDate(takings.to, language)}`;
  const rows: { id: string; name: string; takings: Takings; isTotal: boolean }[] = [
    ...takings.cashiers.map((cashier) => ({
      id: cashier.cashierId,
      name: cashier.cashierName,
      takings: cashier,
      isTotal: false,
    })),
    { id: 'all', name: t('page.allCashiers'), takings: takings.total, isTotal: true },
  ];

  return (
    <Panel action={ranges} description={period} title={t(`page.range.${range}`)}>
      {takings.cashiers.length === 0 ? (
        <Paragraph className="text-muted" size="sm">
          {t(`page.empty.${range}`)}
        </Paragraph>
      ) : (
        <Table data-cards className="@container/grid">
          <Table.ScrollContainer className="overflow-x-auto">
            <Table.Content aria-label={t('page.takings')}>
              <Table.Header>
                <Table.Column isRowHeader id="cashier">
                  {t('page.cashier')}
                </Table.Column>
                {methods.map((method) => (
                  <Table.Column key={method} className="text-end" id={method}>
                    {t(`method.${method}`)}
                  </Table.Column>
                ))}
                <Table.Column className="@medium/grid:hidden" id="ways">
                  {t('page.ways')}
                </Table.Column>
                <Table.Column className="text-end" id="total">
                  {t('page.total')}
                </Table.Column>
                <Table.Column id="waiting">{t('page.waiting')}</Table.Column>
              </Table.Header>
              <Table.Body>
                {rows.map((row) => (
                  <TakingsRow
                    key={row.id}
                    amount={amount}
                    id={row.id}
                    isTotal={row.isTotal}
                    methods={methods}
                    name={row.name}
                    takings={row.takings}
                  />
                ))}
              </Table.Body>
            </Table.Content>
          </Table.ScrollContainer>
        </Table>
      )}
    </Panel>
  );
}

type TakingsRowProps = {
  id: string;
  name: string;
  takings: Takings;
  methods: readonly PaymentMethod[];
  amount: (minor: number) => string;
  isTotal: boolean;
};

function TakingsRow({ id, name, takings, methods, amount, isTotal }: TakingsRowProps) {
  const t = useTranslations('money');
  const weight = isTotal ? 'font-semibold' : '';
  const ways = methods
    .filter((method) => takings.byMethod[method] > 0)
    .map((method) => `${t(`method.${method}`)} ${amount(takings.byMethod[method])}`)
    .join(' · ');

  return (
    <Table.Row className={isTotal ? 'border-t border-separator' : ''} id={id}>
      <Table.Cell className={weight} data-card="title">
        <span className="cell-value">{name}</span>
      </Table.Cell>
      {methods.map((method) => (
        <Table.Cell key={method} className={`text-end tabular-nums ${weight}`} data-card="off">
          <span className="cell-value">{amount(takings.byMethod[method])}</span>
        </Table.Cell>
      ))}
      <Table.Cell className="@medium/grid:hidden" data-card="meta">
        <span className="cell-value">{ways}</span>
      </Table.Cell>
      <Table.Cell className={`text-end tabular-nums ${weight}`} data-card="amount">
        <span className="cell-value">{amount(takings.confirmedMinor)}</span>
      </Table.Cell>
      <Table.Cell data-card="state">
        <span className="cell-value">
          {takings.waitingCount > 0 && (
            <StatusChip tone="attention">{amount(takings.waitingMinor)}</StatusChip>
          )}
        </span>
      </Table.Cell>
    </Table.Row>
  );
}

export type MoneyDueListProps = { due: MoneyDue; language: Language; venueName: string };

/**
 * What bookings owe on instalments due in the week ahead (decision 726), overdue first and then
 * by the day it falls due, each with a WhatsApp reminder written for the manager's own phone
 * (decision 825; doc 22's sixth rule: free messages by default).
 */
export function MoneyDueList({ due, language, venueName }: MoneyDueListProps) {
  const t = useTranslations('money.page');
  const amount = (minor: number) => moneyIn(minor, due.currency, language);
  const day = (date: string) => `${bsDate(date, language)} (${adDay(date, language)})`;
  const bookings = due.bookings.toSorted((a, b) => {
    const overdueFirst = Number(b.overdueMinor > 0) - Number(a.overdueMinor > 0);

    return overdueFirst !== 0
      ? overdueFirst
      : (a.nextDueOn ?? a.date).localeCompare(b.nextDueOn ?? b.date);
  });

  return (
    <Panel description={amount(due.dueByMinor)} title={t('dueBy', { date: day(due.by) })}>
      {bookings.length === 0 ? (
        <Paragraph className="text-muted" size="sm">
          {t('dueEmpty')}
        </Paragraph>
      ) : (
        <ul className="flex flex-col divide-y divide-separator">
          {bookings.map((booking) => {
            // In Nepali, as the family reads it, whatever the dashboard's language (decision 912).
            const text = familyWords('dueText', {
              family: booking.familyName,
              amount: moneyIn(booking.dueByMinor, due.currency, 'ne'),
              venue: venueName,
            });

            return (
              <li key={booking.bookingId} className="flex items-center gap-3 py-3 text-sm">
                <div className="flex min-w-0 grow flex-col">
                  <Link
                    className="truncate font-medium text-link"
                    href={`/venue/bookings/${booking.bookingId}`}
                  >
                    {booking.familyName}
                  </Link>
                  <span className="truncate text-xs text-muted">
                    {booking.nextDueOn
                      ? t('next', { date: day(booking.nextDueOn) })
                      : t('function', { date: day(booking.date) })}
                  </span>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1">
                  <span className="font-semibold tabular-nums">{amount(booking.dueByMinor)}</span>
                  {booking.overdueMinor > 0 && (
                    <StatusChip tone="problem">
                      {t('overdue', { amount: amount(booking.overdueMinor) })}
                    </StatusChip>
                  )}
                </div>
                <a
                  aria-label={t('remindLabel', { family: booking.familyName })}
                  className={`shrink-0 ${buttonVariants({ size: 'sm', variant: 'secondary' })}`}
                  href={`https://wa.me/?text=${encodeURIComponent(text)}`}
                  rel="noreferrer"
                  target="_blank"
                >
                  <PaperPlane aria-hidden />
                  {t('remind')}
                </a>
              </li>
            );
          })}
        </ul>
      )}
    </Panel>
  );
}
