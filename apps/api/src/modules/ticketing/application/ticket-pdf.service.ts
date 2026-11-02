import { Injectable, Logger } from '@nestjs/common';
import { describeRefundPolicy } from '@ticketpulse/contracts';
import { formatLongDate, formatTime } from '@ticketpulse/i18n';
import { ClsService } from 'nestjs-cls';
import sharp from 'sharp';

import { EnvService } from '../../../core/config/env.service.js';
import { TenantContext } from '../../../core/tenancy/tenant-context.js';
import { EventsService } from '../../events/index.js';
import type { OrderRecord } from '../../orders/index.js';
import { signTicket } from '../domain/ticket-credential.js';
import { renderTicketPdf } from '../infrastructure/ticket-pdf.js';
import { renderTicketQr } from '../infrastructure/ticket-qr.js';
import { TicketsRepository } from '../infrastructure/tickets.repository.js';

const COVER_WIDTH = 1000;
const COVER_TIMEOUT_MS = 3_000;

/** A printed ticket holds its QR codes, so everyone who reaches this must already own them. */
@Injectable()
export class TicketPdfService {
  private readonly logger = new Logger(TicketPdfService.name);

  constructor(
    private readonly tickets: TicketsRepository,
    private readonly events: EventsService,
    private readonly tenant: TenantContext,
    private readonly cls: ClsService,
    private readonly env: EnvService,
  ) {}

  /** A ticket is worth more than its artwork, so a cover that won't load is left out. */
  private async cover(url: string | null): Promise<Buffer | null> {
    if (!url) {
      return null;
    }

    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(COVER_TIMEOUT_MS) });

      if (!response.ok) {
        return null;
      }

      return await sharp(Buffer.from(await response.arrayBuffer()))
        .resize({ width: COVER_WIDTH, withoutEnlargement: true })
        .flatten({ background: '#ffffff' })
        .jpeg()
        .toBuffer();
    } catch (error) {
      this.logger.warn({ error }, 'Left a ticket PDF without its cover');

      return null;
    }
  }

  /** Null when no ticket on the order still works. `ticketIds` narrows it to one person's. */
  async forOrder(order: OrderRecord, ticketIds?: readonly string[]): Promise<Buffer | null> {
    const secret = this.env.get('TICKET_SIGNING_SECRET');
    const issued = (await this.tickets.listForOrder(order.id)).filter(
      ({ id, status }) => status === 'VALID' && (!ticketIds || ticketIds.includes(id)),
    );

    if (issued.length === 0) {
      return null;
    }

    const event = await this.cls.run(() => {
      this.tenant.enter(order.organizationId);

      return this.events.find(order.eventId);
    });
    const { timezone: timeZone, startsAt } = event;

    return renderTicketPdf({
      eventName: event.name,
      organiserName: await this.events.organiserName(order.eventId),
      when: `${formatLongDate(startsAt, { timeZone })}, ${formatTime(startsAt, { timeZone })}`,
      venueName: event.venueName,
      venueAddress: [event.venueAddress, event.city].filter((part) => part !== '').join(', '),
      orderCode: order.code,
      refundPolicy: describeRefundPolicy(event),
      minimumAge: event.minimumAge,
      cover: await this.cover(event.coverImageUrl),
      tickets: await Promise.all(
        issued.map(async ({ id, eventId, keyId, name, manualCode, orderItemId, attendeeName }) => ({
          name,
          holderName: attendeeName || `${order.firstName} ${order.lastName}`,
          code: manualCode,
          choices: order.items.find((item) => item.id === orderItemId)?.choiceNames ?? [],
          qr: await renderTicketQr(signTicket(secret, { eventId, ticketId: id, keyId })),
        })),
      ),
    });
  }
}
