import { doorControllerListStaff, ticketTypesControllerList } from '@mela/api-client';
import { eventStaffListSchema, ticketTypeListSchema, type TicketTypeView } from '@mela/contracts';
import { queryOptions } from '@tanstack/react-query';

import { api } from './session';

/**
 * Everything read about running one event: its tickets, its team, its door, its guests and its
 * box office. A change on any of those pages reads them all again, as each names the others: a
 * gate's tickets, a person's gates, a seller's tickets.
 */
export const runningKey = (organizationId: string, eventId: string) =>
  ['running', organizationId, eventId] as const;

/** The event's tickets, in board order, with what each has left on sale. */
export const eventTicketsQuery = (organizationId: string, eventId: string) =>
  queryOptions({
    queryKey: [...runningKey(organizationId, eventId), 'tickets'] as const,
    queryFn: async () => {
      const reply = await ticketTypesControllerList({
        client: api,
        path: { orgId: organizationId, eventId },
        throwOnError: true,
      });

      return ticketTypeListSchema.parse(reply.data).items;
    },
  });

/**
 * Who is on the event: its managers and door staff, with their gates, and who could be added. Box
 * office sellers come from its candidates too, as the dashboard's do.
 */
export const eventStaffQuery = (organizationId: string, eventId: string) =>
  queryOptions({
    queryKey: [...runningKey(organizationId, eventId), 'staff'] as const,
    queryFn: async () => {
      const reply = await doorControllerListStaff({
        client: api,
        path: { orgId: organizationId, eventId },
        throwOnError: true,
      });

      return eventStaffListSchema.parse(reply.data);
    },
  });

/** The tickets that let someone in, and aren't archived: what a gate sends or a guest is given. */
export function entryTickets(tickets: readonly TicketTypeView[]): { id: string; name: string }[] {
  return tickets
    .filter(({ status, itemType }) => status !== 'ARCHIVED' && itemType === 'ADMISSION')
    .map(({ id, name }) => ({ id, name }));
}

/** Only they choose who manages an event, so a manager can't hand themselves more (doc 03). */
export const assignsManagers = (role: string | undefined) => role === 'owner' || role === 'admin';
