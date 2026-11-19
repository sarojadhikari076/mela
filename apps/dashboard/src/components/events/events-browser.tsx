'use client';

import { Calendar, LayoutCellsLarge, ListUl, Plus } from '@gravity-ui/icons';
import { EVENT_STATUSES, type Page } from '@mela/contracts';
import { EmptyState, Segmented } from '@mela/ui';
import { useTranslations } from 'next-intl';
import { useState, type ReactNode } from 'react';

import { EVENTS_VIEW_COOKIE, type EventsView } from '../../lib/event-view';
import { ButtonLink } from '../../shared/button-link';
import { DataGrid } from '../../shared/data/data-grid';
import { ListPagination } from '../../shared/data/list-pagination';
import { useList } from '../../shared/data/list-scope';
import { ListToolbar } from '../../shared/data/list-toolbar';

import { EventCard, eventHref, type EventRow } from './event-card';
import { eventColumns } from './event-columns';

/** The widest grid's first row, whose covers are above the fold. */
const FIRST_ROW = 4;

const COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 365;

export type ViewToggleProps = {
  view: EventsView;
  onChange: (next: EventsView) => void;
};

function ViewToggle({ view, onChange }: ViewToggleProps) {
  const t = useTranslations('events');

  return (
    <Segmented
      label={t('view')}
      options={[
        { id: 'cards', label: t('cardView'), icon: LayoutCellsLarge },
        { id: 'table', label: t('tableView'), icon: ListUl },
      ]}
      size="md"
      value={view}
      onChange={(next) => {
        onChange(next === 'table' ? 'table' : 'cards');
      }}
    />
  );
}

export type EventsBrowserProps = {
  page: Page<EventRow>;
  canEdit: boolean;
  defaultView: EventsView;
  isFiltered: boolean;
  showSales: boolean;
};

export function EventsBrowser({
  page,
  canEdit,
  defaultView,
  isFiltered,
  showSales,
}: EventsBrowserProps) {
  const { isPending } = useList();
  const [view, setView] = useState(defaultView);
  const t = useTranslations('events');
  const labels = useTranslations('eventLabels');
  const columnWords = useTranslations('events.columns');
  const statusFilter = {
    param: 'status',
    label: t('filterStatus'),
    allLabel: t('allEvents'),
    options: EVENT_STATUSES.map((value) => ({ value, label: labels(`status.${value}`) })),
  };

  function changeView(next: EventsView) {
    setView(next);
    document.cookie = `${EVENTS_VIEW_COOKIE}=${next}; path=/; max-age=${String(COOKIE_MAX_AGE_SECONDS)}; samesite=lax`;
  }

  /**
   * A link to `/events/new`, not a drawer. Creating an event is a multi-step form with its own
   * address, so it is a page: it can be linked to, reloaded, shared and backed out of, and the
   * steps are reachable without a sheet on top of the list that started it.
   */
  const createButton = canEdit && (
    <ButtonLink href="/events/new">
      <Plus aria-hidden />
      {t('createEvent')}
    </ButtonLink>
  );

  const noResults: ReactNode = isFiltered ? (
    <EmptyState title={t('noMatch')}>{t('noMatchHint')}</EmptyState>
  ) : (
    <EmptyState action={createButton} icon={Calendar} size="lg" title={t('noEvents')}>
      {canEdit ? t('noEventsEditor') : t('noEventsViewer')}
    </EmptyState>
  );

  const columns = eventColumns({ canEdit, showSales, t: columnWords });

  return (
    <>
      <ListToolbar filters={[statusFilter]} searchLabel={t('search')}>
        {/* A phone always gets cards: a table of events is a list of names there. */}
        <div className="hidden @medium/page:flex">
          <ViewToggle view={view} onChange={changeView} />
        </div>
      </ListToolbar>

      {page.total === 0 ? (
        noResults
      ) : view === 'cards' ? (
        <>
          {/* One column on a phone scrolls with the page: a box of its own there showed a card and
              a half above the pager. From medium it is as tall as its cards, up to the height
              left, where it scrolls inside itself, as a list's table does (decision 808). */}
          <div
            className={`-m-1 grid auto-rows-max gap-4 p-1 transition-opacity @medium/page:min-h-0 @medium/page:flex-initial @medium/page:grid-cols-2 @medium/page:overflow-y-auto @expanded/page:grid-cols-3 @large/page:grid-cols-4 ${isPending ? 'opacity-60' : ''}`}
          >
            {page.items.map((event, index) => (
              <EventCard
                key={event.id}
                canEdit={canEdit}
                event={event}
                isEager={index < FIRST_ROW}
                showSales={showSales}
              />
            ))}
          </div>
          <ListPagination page={page.page} pageSize={page.pageSize} total={page.total} />
        </>
      ) : (
        <DataGrid
          columns={columns}
          defaultSort={{ column: 'startsAt', direction: 'asc' }}
          empty={noResults}
          getRowId={({ id }) => id}
          label={t('gridLabel')}
          page={page}
          rowHref={eventHref}
        />
      )}
    </>
  );
}
