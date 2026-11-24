'use client';

import { ListUl } from '@gravity-ui/icons';
import { languageOf, type BookingList, type BookingRow, type BookingStatus } from '@mela/contracts';
import { EmptyState, STATUS_TONES, StatusChip } from '@mela/ui';
import type { Route } from 'next';
import { useLocale, useTranslations } from 'next-intl';

import { moneyIn } from '../../lib/booking-money-format';
import { ButtonLink } from '../../shared/button-link';
import { DataGrid, type DataColumn } from '../../shared/data/data-grid';
import { ListScope } from '../../shared/data/list-scope';
import { ListToolbar, type ListFilter } from '../../shared/data/list-toolbar';
import { NavTabs, type NavTab } from '../../shared/nav-tabs';
import { PageHeader } from '../../shared/shell/page-header';
import { ListTemplate } from '../../shared/templates/list-template';
import { TextLink } from '../../shared/text-link';

import { useSlotText, type Names } from './booking-rows';
import { LogEnquiryButton } from './log-enquiry-button';
import { STANDING } from './slot-styles';

export type BookingsListProps = {
  organizationId: string;
  page: BookingList;
  names: Names;
  halls: readonly { id: string; name: string }[];
  /** The state tabs, their addresses keeping the search and hall. */
  tabs: readonly NavTab[];
  status: BookingStatus | null;
  /** Whether a search or a hall cuts the list, which an empty list then has to say. */
  isSearched: boolean;
  /** The address of every booking, for a state that has none. */
  allHref: Route;
  canWrite: boolean;
};

/**
 * A venue's bookings (doc 22, P1d; redesigned in decision 822): a tab a state with its count, a
 * search by name or number, the hall and the order, then a page of 25 in a `DataGrid`. On a phone
 * a row is a ledger line: the family and its state, the function under it, what is due beside it.
 */
export function BookingsList({
  organizationId,
  page,
  names,
  halls,
  tabs,
  status,
  isSearched,
  allHref,
  canWrite,
}: BookingsListProps) {
  const t = useTranslations('bookings');
  const columns = useColumns(names);
  const logEnquiry = canWrite && <LogEnquiryButton organizationId={organizationId} />;
  const header = <PageHeader actions={logEnquiry} title={t('list.title')} />;
  const isDated = status === 'HELD' || status === 'CONFIRMED';
  const filters: ListFilter[] = [
    ...(halls.length > 1
      ? [
          {
            param: 'hallId',
            label: t('list.hall'),
            allLabel: t('list.allHalls'),
            options: halls.map(({ id, name }) => ({ value: id, label: name })),
          },
        ]
      : []),
    // "No order chosen" is the tab's own: by date for held and confirmed, newest for the rest.
    {
      param: 'sort',
      label: t('list.order'),
      allLabel: t(isDated ? 'list.byDate' : 'list.newest'),
      options: [
        isDated
          ? { value: 'newest', label: t('list.newest') }
          : { value: 'date', label: t('list.byDate') },
      ],
    },
  ];

  if (page.counts.ALL === 0 && !isSearched) {
    return (
      <ListTemplate aria-label={t('list.title')}>
        {header}
        <EmptyState action={logEnquiry} icon={ListUl} size="lg" title={t('list.noneYet')}>
          {t('list.noneYetHint')}
        </EmptyState>
      </ListTemplate>
    );
  }

  return (
    <ListTemplate aria-label={t('list.title')}>
      {/* The title is 8px over the tabs, as every title with tabs under it is (decision 901). */}
      <div className="flex flex-col gap-2">
        {header}
        <NavTabs label={t('list.label')} tabs={tabs} />
      </div>
      <ListScope>
        <ListToolbar filters={filters} searchLabel={t('list.search')} />
        <DataGrid
          columns={columns}
          empty={
            isSearched || !status ? (
              <EmptyState isPlain size="sm" title={t('list.noMatch')}>
                {t('list.noMatchHint')}
              </EmptyState>
            ) : (
              <EmptyState
                isPlain
                action={
                  <ButtonLink href={allHref} variant="secondary">
                    {t('list.showAll')}
                  </ButtonLink>
                }
                size="sm"
                title={t(`list.none.${status}`)}
              />
            )
          }
          getRowId={({ id }) => id}
          label={t('list.bookings')}
          page={page}
          rowHref={({ id }) => `/venue/bookings/${id}`}
        />
      </ListScope>
    </ListTemplate>
  );
}

/** Family · Function · Occasion · Guests · Total · Due · Status, and which of them a card keeps. */
function useColumns(names: Names): DataColumn<BookingRow>[] {
  const t = useTranslations('bookings');
  const language = languageOf(useLocale());
  const slotText = useSlotText(names);
  // A dash holds a table's column; a phone's ledger line just leaves the amount out. Each row is
  // in its own booking's currency, which a past one keeps when the venue's changes (1079).
  const money = (amount: number | null, currency: string) =>
    amount === null ? (
      <span className="hidden text-muted @medium/grid:inline">—</span>
    ) : (
      moneyIn(amount, currency, language)
    );

  return [
    {
      id: 'family',
      header: t('list.column.family'),
      isRowHeader: true,
      cell: ({ id, familyName }) => (
        <TextLink className="font-medium" href={`/venue/bookings/${id}` as Route}>
          {familyName}
        </TextLink>
      ),
    },
    {
      id: 'function',
      header: t('list.column.function'),
      card: 'meta',
      cell: ({ slot, status }) =>
        !slot ? (
          <span className="text-muted">{t('list.noSlot')}</span>
        ) : STANDING.includes(status) ? (
          slotText(slot)
        ) : (
          <span className="text-muted">{t('list.askedFor', { slot: slotText(slot) })}</span>
        ),
    },
    {
      id: 'occasion',
      header: t('list.column.occasion'),
      card: 'off',
      from: 'wide',
      cell: ({ occasion }) => t(`occasion.${occasion}`),
    },
    {
      id: 'guests',
      header: t('list.column.guests'),
      card: 'off',
      align: 'end',
      from: 'widest',
      cell: ({ guests }) =>
        guests === null ? (
          <span className="text-muted">—</span>
        ) : (
          <span className="tabular-nums">{guests}</span>
        ),
    },
    {
      id: 'total',
      header: t('list.column.total'),
      card: 'off',
      align: 'end',
      from: 'wide',
      cell: ({ totalMinor, currency }) => (
        <span className="tabular-nums">{money(totalMinor, currency)}</span>
      ),
    },
    {
      id: 'due',
      header: t('list.column.due'),
      card: 'amount',
      align: 'end',
      cell: ({ dueMinor, currency }) =>
        dueMinor === 0 ? (
          <span className="text-muted">{t('list.paid')}</span>
        ) : (
          <span className="tabular-nums">{money(dueMinor, currency)}</span>
        ),
    },
    {
      id: 'status',
      header: t('list.column.status'),
      card: 'state',
      cell: ({ status }) => (
        <StatusChip tone={STATUS_TONES.booking[status]}>{t(`status.${status}`)}</StatusChip>
      ),
    },
  ];
}
