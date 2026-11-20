import { readableCode, type EventInput } from '@mela/contracts';
import { Injectable, Logger } from '@nestjs/common';

import { AuditLog, SYSTEM_ACTOR } from '#core/audit/audit-log.js';
import { DomainError } from '#core/errors/domain-error.js';
import { reportProblem } from '#core/errors/report-problem.js';

import type { FamilyBookingFacts } from '../../bookings/index.js';
import { TicketCategoriesService, TicketTypesService } from '../../catalog/index.js';
import { EventsService } from '../../events/index.js';
import { GuestsService } from '../../guests/index.js';
import { PassAdmits } from '../../ticketing/index.js';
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

/** Who issued or revoked a pass, in the venue's audit log: never a household's name (rule 4). */
const FAMILY_PAGE = { ...SYSTEM_ACTOR, name: 'The family’s page', email: 'Mela' };

/** The start of a calendar day in Nepal's clock, which never changes its offset (decision 693). */
const startOfNepalDay = (date: string) => Date.parse(`${date}T00:00:00+05:45`);

/**
 * The function as an event: unlisted, on the booking's day and shift in Nepal's time, at its hall,
 * named by the family. Made from this, and moved to it whenever the booking changes (decision 934).
 */
function functionEventInput(facts: FamilyBookingFacts): EventInput {
  const day = startOfNepalDay(facts.date ?? '');

  return {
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
  };
}

/**
 * Household passes (doc 22, P2c; decisions 931 to 935). A confirmed booking's function becomes a
 * private, unlisted event in the venue's organisation, made through the modules that own events,
 * tickets and guests, so the door app's QR codes, offline vault, manifests and gates work on it
 * unchanged. Each household that says some are coming gets a guest order with one pass, which
 * admits up to the people it invites (decision 930). The pass is named by a code, never the
 * household, so no manifest, guest list or audit entry the venue reads carries a guest's name.
 *
 * In the HTTP app and the worker alike: the worker makes the function follow its booking.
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
    private readonly functionEvents: FunctionEventsRepository,
    private readonly households: HouseholdsRepository,
    private readonly audit: AuditLog,
  ) {}

  /**
   * The household's pass, issued once it says some are coming at a confirmed booking. Best
   * effort: an answer stands even if its pass can't be made now, and the pass is made when the
   * household next opens its link or the booking next changes (decision 935).
   */
  async issueIfDue(facts: FamilyBookingFacts, household: HouseholdRow): Promise<void> {
    try {
      await this.issue(facts, household);
    } catch (error) {
      reportProblem(this.logger, { err: error, bookingId: facts.id }, 'A household pass failed');
    }
  }

  /**
   * The function as the booking now stands (decision 934), from the worker on every change that
   * could move it, and safe to repeat: confirmed, the event at the booking's day, hall and shift
   * and every pass still due issued; cancelled, the passes not yet used revoked and the event off
   * the door's list. A failure throws, so the worker tries again.
   */
  async follow(facts: FamilyBookingFacts): Promise<void> {
    this.audit.enter(FAMILY_PAGE);

    if (facts.status === 'CANCELLED') {
      await this.retire(facts.id);
      return;
    }

    if (facts.status !== 'CONFIRMED' || facts.date === null) {
      return;
    }

    await this.move(facts);

    for (const household of await this.households.live(facts.id)) {
      await this.issue(facts, household);
    }
  }

  /** A pass that admits who the household now invites, when the family changes the number. */
  async followInvited(household: HouseholdRow): Promise<void> {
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
      await this.revoke(made.eventId, household.passOrderId);
    } catch (error) {
      reportProblem(this.logger, { err: error, bookingId }, 'A household pass was not revoked');
    }
  }

  /** Issues one household's pass if it is due, and throws if it can't. */
  private async issue(facts: FamilyBookingFacts, household: HouseholdRow): Promise<void> {
    if (!isDue(facts, household)) {
      return;
    }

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
  }

  /** The event at the booking's day, hall and shift, and named by its family; unchanged if so. */
  private async move(facts: FamilyBookingFacts): Promise<void> {
    const made = await this.functionEvents.find(facts.id);

    if (!made) {
      return;
    }

    const event = await this.events.find(made.eventId);
    const input = functionEventInput(facts);
    const isWhereItShouldBe =
      event.name === input.name &&
      event.venueAddress === input.venueAddress &&
      Date.parse(event.startsAt) === Date.parse(input.startsAt) &&
      Date.parse(event.endsAt) === Date.parse(input.endsAt);

    if (event.status === 'PUBLISHED' && !isWhereItShouldBe) {
      await this.events.update(made.eventId, String(event.version), input);
    }
  }

  /**
   * A cancelled booking's function: every pass not yet used revoked, so it scans as cancelled,
   * and the event unpublished and archived, so no door lists it. A pass already used stays, as a
   * guest's does once let in, and so do the arrivals it counted.
   */
  private async retire(bookingId: string): Promise<void> {
    const made = await this.functionEvents.find(bookingId);

    if (!made) {
      return;
    }

    for (const orderId of await this.households.passOrders(bookingId)) {
      await this.revoke(made.eventId, orderId);
    }

    const event = await this.events.find(made.eventId);

    if (event.status === 'PUBLISHED') {
      const draft = await this.events.transition(made.eventId, String(event.version), 'UNPUBLISH');

      await this.events.transition(made.eventId, String(draft.version), 'ARCHIVE');
    } else if (event.status === 'DRAFT') {
      await this.events.transition(made.eventId, String(event.version), 'ARCHIVE');
    }
  }

  /** Revoked, or already revoked or used: a guest's own rules, which answer with a refusal. */
  private async revoke(eventId: string, orderId: string): Promise<void> {
    try {
      await this.guests.revoke(eventId, orderId);
    } catch (error) {
      if (!(error instanceof DomainError)) {
        throw error;
      }
    }
  }

  /**
   * The booking's event, made the first time it's needed. Two requests making it at once both
   * make one; the first named stands, and the other is taken off the door's list and archived.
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
    // Made by the booking, and so outside the venue's plan of events (decision 936).
    const event = await this.events.create(
      functionEventInput(facts),
      'NPR',
      { placement: {}, writeLineup: () => Promise.resolve() },
      { isFunction: true },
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
