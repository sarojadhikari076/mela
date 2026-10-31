import type { TicketKind } from '@ticketpulse/contracts';

export const TICKET_KIND_LABELS: Record<TicketKind, string> = {
  PAID: 'Paid',
  FREE: 'Free',
  DONATION: 'Donation',
};
