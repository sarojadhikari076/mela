import { readableCode, type HouseholdInvitation } from '@mela/contracts';
import { Injectable, Logger } from '@nestjs/common';

import { AuditLog, SYSTEM_ACTOR } from '#core/audit/audit-log.js';
import { DomainError } from '#core/errors/domain-error.js';
import { reportProblem } from '#core/errors/report-problem.js';

import type { FamilyBookingFacts } from '../../bookings/index.js';
import { TicketCategoriesService, TicketTypesService } from '../../catalog/index.js';
import { Arrivals } from '../../checkin/index.js';
import { EventsService } from '../../events/index.js';
import { GuestsService } from '../../guests/index.js';
import { PassAdmits, TicketQrs } from '../../ticketing/index.js';
import {
  FunctionEventsRepository,
  type FunctionEventRow,
} from '../infrastructure/function-events.repository.js';
import {
  HouseholdsRepository,
  type HouseholdRow,
} from '../infrastructure/households.repository.js';

/** As many passes as a booking may invite households (`MAX_HOUSEHOLDS`). */
const PASS_CAPACITY = 600;
const MINUTE_MS = 60_000;

/** Who issued a pass, in the venue's audit log: never a household's name (rule 4). */
const FAMILY_PAGE = { ...SYSTEM_ACTOR, name: 'The family’s page', email: 'Mela' };

/** The start of a calendar day in Nepal's clock, which never changes its offset (decision 693). */
const startOfNepalDay = (date: string) => Date.parse(`${date}T00:00:00+05:45`);

export type HouseholdPass = NonNullable<HouseholdInvitation['pass']>;

/**
 * Household passes (doc 22, P2c; decisions 931 to 933). A confirmed booking's function becomes a
 * private, unlisted event in the venue's organisation, made through the modules that own events,
 * tickets and guests, so the door app's QR codes, offline vault, manifests and gates work on it
 * unchanged. Each household that says some are coming gets a guest order with one pass, which
 * admits up to the people it invites (decision 930). The pass is named by a code, never the
 * household, so no manifest, guest list or audit entry the venue reads carries a guest's name.
 */
@Injectable()
export class FunctionPasses {
  private readonly logger = new Logger(FunctionPasses.name);

  constructor(
    private readonly events: EventsService,
    private readonly categories: TicketCategoriesService,
    private readonly ticketTypes: TicketTypesService,
    private readonly guests: GuestsService,
    private readonly admits: PassAdmits,
    private readonly qrs: TicketQrs,
    private readonly arrivals: Arrivals,
    private readonly functionEvents: FunctionEventsRepository,
    private readonly households: HouseholdsRepository,
    private readonly audit: AuditLog,
  ) {}

  /**
   * The household's pass, issued once it says some are coming at a confirmed booking. Best
   * effort: an answer stands even if its pass can't be made now, and the family's page issues any
   * still due (`issueDue`).
   */
  async issueIfDue(facts: FamilyBookingFacts, household: HouseholdRow): Promise<void> {
    if (!isDue(facts, household)) {
      return;
    }

    try {
      this.audit.enter(FAMILY_PAGE);

      const made = await this.eventFor(facts);
      const guest = await this.guests.add(made.eventId, {
        firstName: 'Household',
        lastName: readableCode(household.id),
        email: '',
        note: '',
        ticketTypeId: made.ticketTypeId,
        quantity: 1,
        sendEmail: false,
      });

      await this.admits.set(guest.id, household.invited);

      // Two requests issuing one household's pass at once: the first to attach it wins, and the
      // other's pass is revoked, so no second QR for the household stays valid at the door.
      if (!(await this.households.setPassOrder(household.id, guest.id))) {
        await this.guests.revoke(made.eventId, guest.id);
      }
    } catch (error) {
      reportProblem(this.logger, { err: error, bookingId: facts.id }, 'A household pass failed');
    }
  }

  /** Every pass still due on a booking, for one confirmed after its households answered. */
  async issueDue(facts: FamilyBookingFacts): Promise<void> {
    for (const household of await this.households.live(facts.id)) {
      await this.issueIfDue(facts, household);
    }
  }

  /** A pass that admits who the household now invites, when the family changes the number. */
  async follow(household: HouseholdRow): Promise<void> {
    if (household.passOrderId !== null) {
      await this.admits.set(household.passOrderId, household.invited);
    }
  }

  /**
   * A removed household's pass, revoked so it opens nothing at the door. One already used stays,
   * as any guest's does once let in (doc 07). Best effort, as issuing is.
   */
  async withdraw(bookingId: string, household: HouseholdRow): Promise<void> {
    const made = household.passOrderId === null ? null : await this.functionEvents.find(bookingId);

    if (!made || household.passOrderId === null) {
      return;
    }

    try {
      this.audit.enter(FAMILY_PAGE);
      await this.guests.revoke(made.eventId, household.passOrderId);
    } catch (error) {
      if (!(error instanceof DomainError)) {
        reportProblem(this.logger, { err: error, bookingId }, 'A household pass was not revoked');
      }
    }
  }

  /** The pass a household shows at the gate: its QR, its code and how many it admits. */
  async passOf(household: HouseholdRow): Promise<HouseholdPass | null> {
    if (household.passOrderId === null) {
      return null;
    }

    const [qr] = await this.qrs.forOrder(household.passOrderId);

    return qr ? { qrSvg: qr.qrSvg, code: qr.doorCode, admits: household.invited } : null;
  }

  /** People the door has let in at the function, or null before it has an event. */
  async arrived(bookingId: string): Promise<number | null> {
    const made = await this.functionEvents.find(bookingId);

    return made ? this.arrivals.at(made.eventId) : null;
  }

  /**
   * The booking's event, made the first time it's needed. Two requests making it at once both
   * make one; the first named stands, and the other's is taken off the door's list and archived.
   */
  private async eventFor(facts: FamilyBookingFacts): Promise<FunctionEventRow> {
    const known = await this.functionEvents.find(facts.id);

    if (known) {
      return known;
    }

    const { made, version } = await this.make(facts);
    const won = await this.functionEvents.claim(facts.id, made);

    if (won.eventId !== made.eventId) {
      const draft = await this.events.transition(made.eventId, String(version), 'UNPUBLISH');

      await this.events.transition(made.eventId, String(draft.version), 'ARCHIVE');
    }

    return won;
  }

  /**
   * The function as a published, unlisted event with one staff-only ticket, "Household pass": the
   * door lists it, and nobody can take a pass at checkout. Published by its transition alone,
   * without the readiness checks a sale needs (decision 931).
   */
  private async make(
    facts: FamilyBookingFacts,
  ): Promise<{ made: FunctionEventRow; version: number }> {
    const day = startOfNepalDay(facts.date ?? '');
    const event = await this.events.create(
      {
        name: `${facts.familyName} · ${facts.venueName}`,
        eventType: 'OTHER',
        summary: '',
        description: 'Household passes for a family’s function. Not for sale.',
        venueName: facts.venueName,
        venueAddress: facts.hallName ?? facts.venueName,
        city: 'Nepal',
        timezone: 'Asia/Kathmandu',
        minimumAge: null,
        refundPolicy: null,
        refundPolicyDetails: '',
        isListed: false,
        startsAt: new Date(day + (facts.startMinute ?? 0) * MINUTE_MS).toISOString(),
        endsAt: new Date(day + (facts.endMinute ?? 1_440) * MINUTE_MS).toISOString(),
      },
      'NPR',
      { placement: {}, writeLineup: () => Promise.resolve() },
    );
    const category = await this.categories.create(event.id, {
      name: 'Household passes',
      description: '',
    });
    const ticket = await this.ticketTypes.create(event.id, {
      categoryId: category.id,
      name: 'Household pass',
      description: '',
      itemType: 'ADMISSION',
      saleMode: 'STANDALONE',
      visibility: 'STAFF_ONLY',
      kind: 'FREE',
      priceMinor: 0,
      currency: 'NPR',
      ownCapacity: PASS_CAPACITY,
      poolIds: [],
      salesStartsAt: null,
      salesEndsAt: null,
      validFrom: null,
      validUntil: null,
      releaseAfterId: null,
      minPerOrder: 1,
      maxPerOrder: 1,
      maxPerParent: null,
      minimumAge: null,
      parentIds: [],
      optionGroupIds: [],
      imageId: null,
    });

    const published = await this.events.transition(event.id, String(event.version), 'PUBLISH');

    return { made: { eventId: event.id, ticketTypeId: ticket.id }, version: published.version };
  }
}

/** A household that said some are coming, at a confirmed booking with a day, and no pass yet. */
function isDue(facts: FamilyBookingFacts, household: HouseholdRow): boolean {
  return (
    facts.status === 'CONFIRMED' &&
    facts.date !== null &&
    household.passOrderId === null &&
    (household.rsvpCount ?? 0) > 0
  );
}
