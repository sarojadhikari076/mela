import type { Manifest, ManifestQuery } from '@mela/contracts';
import { usableGates } from '@mela/contracts';
import { Injectable } from '@nestjs/common';

import { Clock } from '#core/time/clock.js';

import { TicketTypesService } from '../../catalog/index.js';
import { EventsService } from '../../events/index.js';
import { TicketKeys } from '../../ticketing/index.js';
import { GatesRepository } from '../infrastructure/gates.repository.js';
import { ScansRepository } from '../infrastructure/scans.repository.js';

import { DoorEventsService } from './door-events.service.js';
import { toGateView } from './gates.service.js';

/**
 * Rows written in the last moments may not have committed when this reads, so each cursor steps
 * back this far. A scanner merges by id, so seeing a row twice changes nothing.
 */
const CURSOR_OVERLAP_MS = 60_000;
/** A scanner keeps its manifest until a day after the event ends, then must ask again. */
const VALID_AFTER_END_MS = 24 * 60 * 60 * 1000;

/** Doc 07: what a scanner downloads before doors, and then the changes every few seconds. */
@Injectable()
export class ManifestService {
  constructor(
    private readonly scans: ScansRepository,
    private readonly gates: GatesRepository,
    private readonly events: EventsService,
    private readonly ticketTypes: TicketTypesService,
    private readonly doorEvents: DoorEventsService,
    private readonly keys: TicketKeys,
    private readonly clock: Clock,
  ) {}

  async manifest(
    eventId: string,
    { since, limit, afterTicket, afterScan }: ManifestQuery,
  ): Promise<Manifest> {
    const event = await this.events.find(eventId);
    const now = this.clock.now();
    const from = since === undefined ? undefined : new Date(since);
    const [allGates, assigned, tickets, admissions, keyIds, entryWindows] = await Promise.all([
      this.gates.list(eventId, true),
      this.doorEvents.assignedGates(eventId),
      this.scans.manifestTickets(eventId, from, { after: afterTicket, take: limit }),
      this.scans.manifestAdmissions(eventId, from, { after: afterScan, take: limit }),
      this.scans.keyIds(eventId),
      this.ticketTypes.entryWindows(eventId),
    ]);
    const open = allGates.filter(({ archivedAt }) => archivedAt === null);

    return {
      event: {
        id: event.id,
        name: event.name,
        status: event.status,
        startsAt: new Date(event.startsAt).toISOString(),
        endsAt: new Date(event.endsAt).toISOString(),
        timezone: event.timezone,
        venueName: event.venueName,
        city: event.city,
        gates: usableGates(open, assigned).map(({ id, name }) => ({ id, name })),
      },
      cursor: new Date(now.getTime() - CURSOR_OVERLAP_MS).toISOString(),
      isFull: from === undefined,
      validUntil: new Date(Date.parse(event.endsAt) + VALID_AFTER_END_MS).toISOString(),
      // A retired key is left out, so the phone admits none of its tickets (decision 1060).
      keys: keyIds.flatMap((keyId) => {
        const publicKey = this.keys.publicKey(eventId, keyId);

        return publicKey === null ? [] : [{ keyId, publicKey }];
      }),
      gates: allGates.map(toGateView),
      // Always in full, even in a delta: there are a handful at most, and a phone that missed a
      // change to one would let a day pass in on the wrong day.
      entryWindows,
      tickets: tickets.map(
        ({ id, name, manualCode, status, attendeeName, order, item, admits }) => ({
          id,
          ticketTypeId: item.ticketTypeId,
          ticketName: name,
          holderName: attendeeName || `${order.firstName} ${order.lastName}`,
          buyerName: `${order.firstName} ${order.lastName}`,
          manualCode,
          orderCode: order.code,
          choices: item.choiceNames,
          status,
          admits,
        }),
      ),
      admissions: admissions.map(
        ({ id, ticketId, scannedAt, actorName, gateId, voidedAt, people }) => ({
          scanId: id,
          ticketId,
          at: scannedAt.toISOString(),
          byName: actorName,
          gateId,
          isLive: voidedAt === null,
          people,
        }),
      ),
      ...nextPage(limit, {
        tickets: { count: tickets.length, last: tickets.at(-1)?.id ?? afterTicket },
        scans: { count: admissions.length, last: admissions.at(-1)?.id ?? afterScan },
      }),
    };
  }
}

type ListEnd = { count: number; last: string | undefined };
type NextPageArgs = { tickets: ListEnd; scans: ListEnd };

/**
 * Where the next page starts, when a page was asked for and either list filled it. Both cursors
 * are sent, the finished list's too, so asking again gets nothing more of it rather than all of it
 * from the start.
 */
function nextPage(
  limit: number | undefined,
  { tickets, scans }: NextPageArgs,
): Pick<Manifest, 'next'> {
  if (limit === undefined || (tickets.count < limit && scans.count < limit)) {
    return {};
  }

  return {
    next: {
      ...(tickets.last !== undefined && { afterTicket: tickets.last }),
      ...(scans.last !== undefined && { afterScan: scans.last }),
    },
  };
}
