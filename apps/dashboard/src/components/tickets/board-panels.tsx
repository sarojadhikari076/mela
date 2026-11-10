'use client';

import type { CategoryView, EventView, OptionGroupView, PoolView } from '@mela/contracts';

import type { BoardTicket } from '../../lib/ticket-timing';

import { CategoryDialog } from './category-dialog';
import { TicketDetailsDrawer } from './ticket-details-drawer';
import { TicketDrawer } from './ticket-drawer';

export type OpenPanel =
  | { kind: 'category'; category?: CategoryView }
  | { kind: 'ticket'; category: CategoryView; ticket?: BoardTicket }
  | { kind: 'details'; category: CategoryView; ticket: BoardTicket }
  | null;

export type BoardPanelsProps = {
  panel: OpenPanel;
  setPanel: (panel: OpenPanel) => void;
  organizationId: string;
  event: EventView;
  pools: PoolView[];
  optionGroups: OptionGroupView[];
  allTickets: BoardTicket[];
  canEdit: boolean;
};

/** The dialog or drawer the board opened, if any. */
export function BoardPanels({
  panel,
  setPanel,
  organizationId,
  event,
  pools,
  optionGroups,
  allTickets,
  canEdit,
}: BoardPanelsProps) {
  return (
    <>
      {panel?.kind === 'category' && (
        <CategoryDialog
          organizationId={organizationId}
          eventId={event.id}
          category={panel.category}
          onClose={() => {
            setPanel(null);
          }}
        />
      )}
      {panel?.kind === 'details' && (
        <TicketDetailsDrawer
          canEdit={canEdit}
          category={panel.category}
          eventId={event.id}
          eventSlug={event.slug}
          optionGroups={optionGroups}
          organizationId={organizationId}
          pools={pools}
          ticket={panel.ticket}
          tickets={allTickets}
          timeZone={event.timezone}
          onClose={() => {
            setPanel(null);
          }}
          onEdit={() => {
            setPanel({ ...panel, kind: 'ticket' });
          }}
        />
      )}
      {panel?.kind === 'ticket' && (
        <TicketDrawer
          organizationId={organizationId}
          event={event}
          category={panel.category}
          pools={pools}
          optionGroups={optionGroups}
          ticketTypes={allTickets}
          ticket={panel.ticket}
          onClose={() => {
            setPanel(null);
          }}
        />
      )}
    </>
  );
}
