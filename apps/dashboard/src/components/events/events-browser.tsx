'use client';

import { Calendar, LayoutCellsLarge, ListUl, Plus } from '@gravity-ui/icons';
import { EVENT_STATUSES, type Page } from '@mela/contracts';
import { EmptyState, Segmented } from '@mela/ui';
import { useState, type ReactNode } from 'react';

import { EVENTS_VIEW_COOKIE, type EventsView } from '../../lib/event-view';
import { EVENT_STATUS_LABELS } from '../../lib/labels/event-status';
import { ButtonLink } from '../../shared/button-link';
import { DataGrid } from '../../shared/data/data-grid';
import { ListPagination } from '../../shared/data/list-pagination';
import { useList } from '../../shared/data/list-scope';
import { ListToolbar } from '../../shared/data/list-toolbar';

import { EventCard, eventHref, type EventRow } from './event-card';
import { eventColumns } from './event-columns';

const COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 365;

const STATUS_FILTER = {
  param: 'status',
  label: 'Filter by status',
  allLabel: 'All events',
  options: EVENT_STATUSES.map((value) => ({ value, label: EVENT_STATUS_LABELS[value] })),
};

const VIEW_OPTIONS = [
  { id: 'cards', label: 'Card view', icon: LayoutCellsLarge },
  { id: 'table', label: 'Table view', icon: ListUl },
];

export type ViewToggleProps = {
  view: EventsView;
  onChange: (next: EventsView) => void;
};

function ViewToggle({ view, onChange }: ViewToggleProps) {
  return (
    <Segmented
      label="View"
      options={VIEW_OPTIONS}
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
      Create event
    </ButtonLink>
  );

  const noResults: ReactNode = isFiltered ? (
    <EmptyState icon={Calendar} title="No events match">
      Try another search or status.
    </EmptyState>
  ) : (
    <EmptyState action={createButton} icon={Calendar} size="lg" title="No events yet">
      {canEdit
        ? 'Create your first event to start selling tickets.'
        : 'Events will appear here once someone creates one.'}
    </EmptyState>
  );

  const columns = eventColumns({ canEdit, showSales });

  return (
    <>
      <ListToolbar filters={[STATUS_FILTER]} searchLabel="Search events">
        <ViewToggle view={view} onChange={changeView} />
        {createButton}
      </ListToolbar>

      {page.total === 0 ? (
        noResults
      ) : view === 'cards' ? (
        <>
          <div
            className={`-m-1 grid min-h-0 flex-1 auto-rows-max gap-4 overflow-y-auto p-1 transition-opacity sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 ${isPending ? 'opacity-60' : ''}`}
          >
            {page.items.map((event) => (
              <EventCard key={event.id} canEdit={canEdit} event={event} showSales={showSales} />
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
          label="Events"
          page={page}
          rowHref={eventHref}
        />
      )}
    </>
  );
}
