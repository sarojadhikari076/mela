import {
  GUEST_CSV_COLUMNS,
  type ConfirmGuestImport,
  type GuestImportPreview,
  type GuestImportRequest,
  type GuestImportResult,
} from '@mela/contracts';
import { Injectable } from '@nestjs/common';

import { AuditLog } from '#core/audit/audit-log.js';
import { isUniqueViolation } from '#core/database/prisma-errors.js';
import { PrismaService } from '#core/database/prisma.service.js';
import { toCsv } from '#core/http/csv.js';
import { TenantContext } from '#core/tenancy/tenant-context.js';

import { BasketService } from '../../catalog/index.js';
import { EventsService } from '../../events/index.js';
import { InsufficientCapacityError } from '../../inventory/index.js';
import { GuestOrdersRepository } from '../../orders/index.js';
import { OrganizationLimits } from '../../platform-settings/index.js';
import { parseCsv } from '../domain/csv.js';
import { GuestImportInvalidError, GuestTicketNotAllowedError } from '../domain/guest-errors.js';
import { readGuestRows } from '../domain/guest-rows.js';
import { GuestImportsRepository } from '../infrastructure/guest-imports.repository.js';

import { GUEST_TRANSACTION_OPTIONS, GuestWriter } from './guest-writer.js';

/**
 * A guest list from a spreadsheet. The file is read and checked again on every call, so a confirm
 * never trusts what a preview said, and it is every ready row or none: a file that runs out of
 * places partway adds nobody, so it can be fixed and sent again.
 */
@Injectable()
export class GuestImportsService {
  constructor(
    private readonly writer: GuestWriter,
    private readonly imports: GuestImportsRepository,
    private readonly guestOrders: GuestOrdersRepository,
    private readonly basket: BasketService,
    private readonly events: EventsService,
    private readonly prisma: PrismaService,
    private readonly audit: AuditLog,
    private readonly tenant: TenantContext,
    private readonly limits: OrganizationLimits,
  ) {}

  /** Two example rows that use one of this event's own tickets, so it imports as it is. */
  async template(eventId: string): Promise<string> {
    await this.events.find(eventId);

    const [ticket] = await this.basket.guestTickets(eventId);
    const name = ticket?.name ?? '';

    return toCsv([
      GUEST_CSV_COLUMNS,
      ['Jo', 'Bloggs', 'jo@example.com', name, 2, 'Plus one'],
      ['Sam', 'Taylor', '', name, 1, 'Press'],
    ]);
  }

  /** Read and checked again on every call, so a confirm never trusts what a preview said. */
  async preview(
    eventId: string,
    { csv, ticketTypeId }: GuestImportRequest,
  ): Promise<GuestImportPreview> {
    await this.writer.openEvent(eventId);

    const [tickets, listed] = await Promise.all([
      this.basket.guestTickets(eventId),
      this.guestOrders.listed(eventId),
    ]);
    const { rows, fileProblem } = readGuestRows(parseCsv(csv), tickets, ticketTypeId, listed);
    const ready = rows.filter(({ status }) => status === 'READY');
    const capacity = tickets.flatMap(({ id, name, available }) => {
      const needed = ready
        .filter((row) => row.ticketTypeId === id)
        .reduce((sum, row) => sum + row.quantity, 0);

      return needed === 0 ? [] : [{ ticketTypeId: id, ticketName: name, needed, available }];
    });

    return {
      rows,
      ready: ready.length,
      duplicates: rows.filter(({ status }) => status === 'DUPLICATE').length,
      errors: rows.filter(({ status }) => status === 'ERROR').length,
      tickets: ready.reduce((sum, { quantity }) => sum + quantity, 0),
      capacity,
      fits: capacity.every(({ needed, available }) => needed <= available),
      fileProblem,
    };
  }

  /**
   * Every ready row, or none: a file that runs out of places partway adds nobody, so it can be
   * fixed and sent again. The client key makes a repeated confirm return the first result.
   */
  async confirmImport(eventId: string, input: ConfirmGuestImport): Promise<GuestImportResult> {
    const earlier = await this.imports.find(eventId, input.clientKey);

    if (earlier) {
      return {
        id: earlier.id,
        guests: earlier.guests,
        tickets: earlier.tickets,
        skipped: earlier.skipped,
      };
    }

    const event = await this.writer.openEvent(eventId);
    const preview = await this.preview(eventId, input);

    if (preview.fileProblem) {
      throw new GuestImportInvalidError(preview.fileProblem);
    }

    const short = preview.capacity.find(({ needed, available }) => needed > available);

    if (short) {
      throw new InsufficientCapacityError(
        `${short.ticketName} has ${String(short.available)} places left, and this file needs ${String(short.needed)}.`,
      );
    }

    const tickets = new Map(
      (await this.basket.guestTickets(eventId)).map((ticket) => [ticket.id, ticket]),
    );
    const ready = preview.rows.filter(({ status }) => status === 'READY');
    const emailLimit = await this.limits.limitFor(this.tenant.organizationId, 'guestEmailsPerDay');
    const { id, orderIds } = await this.writer
      .withCodeRetry(() =>
        this.prisma.$transaction(async (transaction) => {
          // Decision 497: every email the file sends comes out of today's allowance, or none does.
          await this.limits.consumeDaily(
            transaction,
            this.tenant.organizationId,
            'guestEmailsPerDay',
            input.sendEmail ? ready.filter(({ email }) => email !== '').length : 0,
            emailLimit,
          );

          const record = await this.imports.create(transaction, {
            organizationId: this.tenant.organizationId,
            eventId,
            clientKey: input.clientKey,
            fileName: input.fileName,
            guests: ready.length,
            tickets: preview.tickets,
            skipped: preview.rows.length - ready.length,
            sendEmail: input.sendEmail,
            actorName: this.audit.actorName,
          });
          const created: string[] = [];

          for (const row of ready) {
            const ticket = row.ticketTypeId === null ? undefined : tickets.get(row.ticketTypeId);

            if (!ticket) {
              throw new GuestTicketNotAllowedError();
            }

            created.push(
              await this.writer.insert(
                transaction,
                event,
                { ...row, ticket },
                { sendEmail: input.sendEmail && row.email !== '', guestImportId: record.id },
              ),
            );
          }

          await this.audit.record(transaction, {
            organizationId: this.tenant.organizationId,
            action: 'GUESTS_IMPORTED',
            targetId: record.id,
            targetLabel: input.fileName,
            after: {
              event: event.name,
              guests: String(record.guests),
              tickets: String(record.tickets),
              skipped: String(record.skipped),
              emailed: input.sendEmail ? 'yes' : 'no',
            },
          });

          return { id: record.id, orderIds: created };
        }, GUEST_TRANSACTION_OPTIONS),
      )
      .catch(async (error: unknown) => {
        // Someone confirmed the same upload at the same moment, and theirs went first.
        const winner = isUniqueViolation(error)
          ? await this.imports.find(eventId, input.clientKey)
          : null;

        if (!winner) {
          throw error;
        }

        return { id: winner.id, orderIds: [] };
      });

    await this.writer.issue(orderIds, eventId);

    const saved = await this.imports.find(eventId, input.clientKey);

    return {
      id,
      guests: saved?.guests ?? orderIds.length,
      tickets: saved?.tickets ?? preview.tickets,
      skipped: saved?.skipped ?? preview.rows.length - ready.length,
    };
  }
}
