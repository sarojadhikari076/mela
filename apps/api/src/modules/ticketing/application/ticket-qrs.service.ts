import { Injectable } from '@nestjs/common';

import { EnvService } from '#core/config/env.service.js';

import { signTicket } from '../domain/ticket-credential.js';
import { renderTicketQrSvg } from '../infrastructure/ticket-qr.js';
import { TicketsRepository } from '../infrastructure/tickets.repository.js';

export type TicketQr = { id: string; name: string; doorCode: string; qrSvg: string };

/**
 * An order's working tickets with their QR codes, for a seller to show across a counter (decision
 * 458). The same signed credential the email, the PDF and the tickets page carry, so the door
 * can't tell where a ticket was bought.
 */
@Injectable()
export class TicketQrs {
  constructor(
    private readonly tickets: TicketsRepository,
    private readonly env: EnvService,
  ) {}

  async forOrder(orderId: string): Promise<TicketQr[]> {
    const secret = this.env.get('TICKET_SIGNING_SECRET');
    const valid = (await this.tickets.listForOrder(orderId)).filter(
      ({ status }) => status === 'VALID',
    );

    return Promise.all(
      valid.map(async ({ id, name, manualCode, keyId, eventId }) => ({
        id,
        name,
        doorCode: manualCode,
        qrSvg: await renderTicketQrSvg(signTicket(secret, { eventId, ticketId: id, keyId })),
      })),
    );
  }
}
