import type { EventView, TicketTypeView } from '@ticketpulse/contracts';
import { formatDateTime } from '@ticketpulse/i18n';

/** Formatted on the server, because browsers name timezones differently. */
export type BoardTicket = TicketTypeView & { timing: string | null; entry: string | null };

function describeTiming(ticket: TicketTypeView, tickets: TicketTypeView[], timeZone: string) {
  const { salesState, salesStartsAt, salesEndsAt, releaseAfterId } = ticket;

  if (salesState === 'WAITING_FOR_RELEASE') {
    const earlier = tickets.find(({ id }) => id === releaseAfterId);

    return earlier ? `After ${earlier.name} ends` : null;
  }

  if (salesStartsAt && salesState === 'SCHEDULED') {
    return `On sale ${formatDateTime(salesStartsAt, { timeZone })}`;
  }

  if (salesEndsAt && salesState === 'ENDED') {
    return `Ended ${formatDateTime(salesEndsAt, { timeZone })}`;
  }

  return salesEndsAt ? `Sales end ${formatDateTime(salesEndsAt, { timeZone })}` : null;
}

export function toBoardTickets(tickets: TicketTypeView[], { timezone }: EventView): BoardTicket[] {
  return tickets.map((ticket) => ({
    ...ticket,
    timing: describeTiming(ticket, tickets, timezone),
    entry: ticket.validFrom
      ? `Entry from ${formatDateTime(ticket.validFrom, { timeZone: timezone })}`
      : null,
  }));
}
