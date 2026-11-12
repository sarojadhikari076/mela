import { isPhoneChannel, offersPhoneChannels, type TicketChannel } from '@mela/contracts';

import { DomainError } from '#core/errors/domain-error.js';

/** A paid channel on an event that can't have one, or on a server that can't send it. */
class TicketChannelNotOfferedError extends DomainError {
  readonly code = 'TICKET_CHANNEL_NOT_OFFERED';
  readonly status = 422;
  readonly title = "Tickets can't be sent that way for this event";
}

type ChannelCheck = {
  channels: readonly TicketChannel[] | undefined;
  currency: string;
  /** Whether this server can send SMS: Sparrow is set up, or it runs locally. */
  isSmsAvailable: boolean;
};

/**
 * Paid channels only where Mela collects the money, so their charges come off a payout, and only
 * where the server can send them (decision 447). Left out, the event keeps what it has.
 */
export function assertTicketChannels({ channels, currency, isSmsAvailable }: ChannelCheck): void {
  const paid = (channels ?? []).filter(isPhoneChannel);

  if (paid.length > 0 && (!offersPhoneChannels(currency) || !isSmsAvailable)) {
    throw new TicketChannelNotOfferedError();
  }
}
