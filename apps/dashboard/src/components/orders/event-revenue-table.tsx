'use client';

import {
  TableBody,
  TableCell,
  TableColumn,
  TableContent,
  TableFooter,
  TableHeader,
  TableRoot,
  TableRow,
  TableScrollContainer,
} from '@heroui/react';
import type { EventSales, Page } from '@mela/contracts';
import { formatCount, formatMoney } from '@mela/i18n';
import type { Route } from 'next';
import { useTranslations } from 'next-intl';

import { ListPagination } from '../../shared/data/list-pagination';
import { TextLink } from '../../shared/text-link';

const SMALL_UP = 'hidden sm:table-cell';

/** Opaque, so rows scrolling underneath don't show through the header. */
const STICKY_HEADER = 'sticky top-0 z-10 bg-surface-secondary';

export type EventRevenueRow = EventSales & { name: string; slug: string | null };

export type EventRevenueTableProps = {
  rows: EventRevenueRow[];
  /** Which slice of the ranking this is. The rows are already cut to it. */
  page: Omit<Page<EventRevenueRow>, 'items'>;
};

/**
 * Revenue by event, ranked. It carries the same footer as every other table, so an organiser with
 * fifty events gets through them the way they get through their orders (doc 04).
 */
export function EventRevenueTable({ rows, page }: EventRevenueTableProps) {
  const t = useTranslations('finance.revenue');

  return (
    <TableRoot className="grid-rows-[minmax(0,1fr)_auto]">
      <TableScrollContainer className="max-h-[32rem] overflow-auto overscroll-contain">
        <TableContent aria-label={t('label')}>
          <TableHeader>
            <TableColumn className={STICKY_HEADER} isRowHeader>
              {t('event')}
            </TableColumn>
            <TableColumn className={`${STICKY_HEADER} text-end ${SMALL_UP}`}>
              {t('orders')}
            </TableColumn>
            <TableColumn className={`${STICKY_HEADER} text-end ${SMALL_UP}`}>
              {t('sold')}
            </TableColumn>
            <TableColumn className={`${STICKY_HEADER} text-end`}>{t('buyersPaid')}</TableColumn>
            <TableColumn className={`${STICKY_HEADER} text-end`}>{t('youReceive')}</TableColumn>
          </TableHeader>
          <TableBody>
            {rows.map(({ eventId, slug, name, orders, items, gross, organiserReceives }) => (
              <TableRow key={eventId} id={eventId}>
                <TableCell>
                  {slug ? (
                    <TextLink
                      prefetchOnHover
                      className="font-medium no-underline hover:underline"
                      href={`/events/${slug}` as Route}
                    >
                      {name}
                    </TextLink>
                  ) : (
                    <span className="font-medium">{name}</span>
                  )}
                </TableCell>
                <TableCell className={`text-end tabular-nums ${SMALL_UP}`}>
                  {formatCount(orders)}
                </TableCell>
                <TableCell className={`text-end tabular-nums ${SMALL_UP}`}>
                  {formatCount(items)}
                </TableCell>
                <TableCell className="text-end tabular-nums">{formatMoney(gross)}</TableCell>
                <TableCell className="text-end tabular-nums">
                  {formatMoney(organiserReceives)}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </TableContent>
      </TableScrollContainer>
      <TableFooter>
        <ListPagination page={page.page} pageSize={page.pageSize} total={page.total} />
      </TableFooter>
    </TableRoot>
  );
}
