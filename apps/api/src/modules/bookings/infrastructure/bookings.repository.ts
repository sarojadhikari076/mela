import {
  isUuid,
  type BookingStatus,
  type BookingSummary,
  type BookingView,
  type Slot,
} from '@mela/contracts';
import { Prisma } from '@mela/db';
import { Injectable } from '@nestjs/common';

import { PrismaService } from '#core/database/prisma.service.js';
import { TenantContext } from '#core/tenancy/tenant-context.js';
import {
  TenantPrismaService,
  type TenantTransaction,
} from '#core/tenancy/tenant-prisma.service.js';

import { STANDING } from '../domain/booking-status.js';
import type { Occupant } from '../domain/slots.js';

/** A calendar day as the database's `date` holds it: midnight UTC of that day. */
export const toDay = (date: string) => new Date(`${date}T00:00:00Z`);
const fromDay = (day: Date) => day.toISOString().slice(0, 10);

export const SUMMARY = {
  id: true,
  status: true,
  familyName: true,
  familyPhone: true,
  occasion: true,
  source: true,
  guests: true,
  hallId: true,
  shiftId: true,
  date: true,
  heldUntil: true,
  lapsedAt: true,
  createdAt: true,
} as const;

const VIEW = {
  ...SUMMARY,
  notes: true,
  cancelledAt: true,
  cancelReason: true,
  totalMinor: true,
  advanceMinor: true,
  phoneVerifiedAt: true,
  appointments: {
    select: { id: true, kind: true, at: true, note: true, doneAt: true },
    orderBy: [{ at: 'asc' }, { id: 'asc' }],
  },
  waitlist: {
    select: {
      id: true,
      bookingId: true,
      hallId: true,
      shiftId: true,
      date: true,
      freedAt: true,
      createdAt: true,
    },
    orderBy: [{ date: 'asc' }, { id: 'asc' }],
  },
} satisfies Prisma.BookingSelect;

type SummaryRow = {
  id: string;
  status: BookingStatus;
  familyName: string;
  familyPhone: string | null;
  occasion: BookingSummary['occasion'];
  source: BookingSummary['source'];
  guests: number | null;
  hallId: string | null;
  shiftId: string | null;
  date: Date | null;
  heldUntil: Date | null;
  lapsedAt: Date | null;
  createdAt: Date;
};

const iso = (value: Date | null) => value?.toISOString() ?? null;

function slotOf({ hallId, shiftId, date }: SummaryRow): Slot | null {
  return hallId && shiftId && date ? { hallId, shiftId, date: fromDay(date) } : null;
}

export function toSummary(row: SummaryRow): BookingSummary {
  return {
    id: row.id,
    status: row.status,
    familyName: row.familyName,
    phone: row.familyPhone,
    occasion: row.occasion,
    source: row.source,
    guests: row.guests,
    slot: slotOf(row),
    heldUntil: iso(row.heldUntil),
    lapsedAt: iso(row.lapsedAt),
    createdAt: row.createdAt.toISOString(),
  };
}

/** The booking row as a step needs it, read under its lock. */
export type LockedBooking = {
  id: string;
  status: BookingStatus;
  familyName: string;
  slot: Slot | null;
  heldUntil: Date | null;
  /** The accepted quote's advance, or null before a quote is accepted. */
  advanceMinor: number | null;
};

export type BookingWrite = {
  status?: BookingStatus;
  quote?: Prisma.InputJsonValue;
  terms?: Prisma.InputJsonValue;
  totalMinor?: number;
  advanceMinor?: number;
  quoteAcceptedAt?: Date;
  phoneVerifiedAt?: Date | null;
  source?: BookingSummary['source'];
  occasion?: BookingSummary['occasion'];
  familyName?: string;
  familyPhone?: string | null;
  guests?: number | null;
  notes?: string;
  slot?: Slot | null;
  heldUntil?: Date | null;
  lapsedAt?: Date | null;
  confirmedAt?: Date | null;
  completedAt?: Date | null;
  cancelledAt?: Date | null;
  cancelReason?: string | null;
};

function columns({ slot, ...write }: BookingWrite) {
  return slot === undefined
    ? write
    : {
        ...write,
        hallId: slot?.hallId ?? null,
        shiftId: slot?.shiftId ?? null,
        date: slot ? toDay(slot.date) : null,
      };
}

/** A family on the waitlist of a slot that hasn't freed yet, with what the calendar needs. */
export type Waiting = { id: string; bookingId: string; familyName: string; slot: Slot };

/**
 * A venue's bookings, their appointments and waitlist (decisions 690 to 697). Every read and write
 * goes through the tenant client, so it names this organisation; the blocks are SQL, in
 * `HallBlocksRepository`. The sweeps that look across every venue use the plain client and only
 * ever read ids, which each step then handles in that venue's own context.
 */
@Injectable()
export class BookingsRepository {
  constructor(
    private readonly prisma: TenantPrismaService,
    private readonly root: PrismaService,
    private readonly tenant: TenantContext,
  ) {}

  /**
   * Locks the booking for this step's transaction; null when it isn't this venue's. With
   * `skipLocked`, null too when another transaction holds it, for a step that can leave it be.
   */
  async lock(
    transaction: TenantTransaction,
    id: string,
    { skipLocked = false }: { skipLocked?: boolean } = {},
  ): Promise<LockedBooking | null> {
    if (!isUuid(id)) {
      return null;
    }

    const [row] = await transaction.$queryRaw<
      {
        id: string;
        status: BookingStatus;
        family_name: string;
        hall_id: string | null;
        shift_id: string | null;
        date: Date | null;
        held_until: Date | null;
        advance_minor: number | null;
      }[]
    >`
      SELECT id, status, family_name, hall_id, shift_id, date, held_until, advance_minor FROM booking
      WHERE id = ${id}::uuid AND organization_id = ${this.tenant.organizationId}::uuid
      FOR UPDATE ${skipLocked ? Prisma.sql`SKIP LOCKED` : Prisma.empty}`;

    if (!row) {
      return null;
    }

    const { hall_id: hallId, shift_id: shiftId, date } = row;

    return {
      id: row.id,
      status: row.status,
      familyName: row.family_name,
      slot: hallId && shiftId && date ? { hallId, shiftId, date: fromDay(date) } : null,
      heldUntil: row.held_until,
      advanceMinor: row.advance_minor,
    };
  }

  async create(
    transaction: TenantTransaction,
    write: Required<Pick<BookingWrite, 'source' | 'occasion' | 'familyName' | 'notes'>> &
      BookingWrite,
  ): Promise<string> {
    const { id } = await transaction.booking.create({
      data: {
        ...(columns(write) as Required<typeof write>),
        organizationId: this.tenant.organizationId,
      },
      select: { id: true },
    });

    return id;
  }

  async update(transaction: TenantTransaction, id: string, write: BookingWrite): Promise<void> {
    await transaction.booking.updateMany({ where: { id }, data: columns(write) });
  }

  async view(
    id: string,
    transaction?: TenantTransaction,
  ): Promise<Omit<BookingView, 'quote' | 'cancellation'> | null> {
    if (!isUuid(id)) {
      return null;
    }

    const client = transaction ?? this.prisma.client;
    const row = await client.booking.findFirst({ where: { id }, select: VIEW });

    if (!row) {
      return null;
    }

    const waiting = row.waitlist.map((entry) => ({
      ...entry,
      familyName: row.familyName,
      phone: row.familyPhone,
      date: fromDay(entry.date),
      freedAt: iso(entry.freedAt),
      createdAt: entry.createdAt.toISOString(),
    }));

    return {
      ...toSummary(row),
      notes: row.notes,
      cancelledAt: iso(row.cancelledAt),
      cancelReason: row.cancelReason,
      totalMinor: row.totalMinor,
      advanceMinor: row.advanceMinor,
      phoneVerifiedAt: iso(row.phoneVerifiedAt),
      appointments: row.appointments.map((appointment) => ({
        ...appointment,
        at: appointment.at.toISOString(),
        doneAt: iso(appointment.doneAt),
      })),
      waitlist: waiting,
    };
  }

  /** Newest first. Enquiries and holds are a working list, so no paging until a venue needs it. */
  async list(status: BookingStatus | undefined): Promise<BookingSummary[]> {
    const rows = await this.prisma.client.booking.findMany({
      where: status ? { status } : {},
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: 200,
      select: SUMMARY,
    });

    return rows.map(toSummary);
  }

  /** The bookings that stand in a hall on these days, for the calendar. */
  async occupants(from: string, to: string): Promise<Occupant[]> {
    const rows = await this.prisma.client.booking.findMany({
      where: { status: { in: [...STANDING] }, date: { gte: toDay(from), lte: toDay(to) } },
      select: {
        id: true,
        status: true,
        familyName: true,
        hallId: true,
        shiftId: true,
        date: true,
        heldUntil: true,
      },
    });

    return rows.flatMap(({ id, status, familyName, hallId, shiftId, date, heldUntil }) =>
      hallId && shiftId && date && status !== 'ENQUIRY' && status !== 'CANCELLED'
        ? [{ bookingId: id, status, familyName, hallId, shiftId, date: fromDay(date), heldUntil }]
        : [],
    );
  }

  /**
   * Families still waiting on slots in these days: their booking is open (an enquiry, or a hold on a
   * second choice), and the slot hasn't freed.
   */
  async waiting(from: string, to: string, transaction?: TenantTransaction): Promise<Waiting[]> {
    const client = transaction ?? this.prisma.client;
    const rows = await client.waitlistEntry.findMany({
      where: {
        freedAt: null,
        date: { gte: toDay(from), lte: toDay(to) },
        booking: { status: { in: ['ENQUIRY', 'HELD'] } },
      },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      select: {
        id: true,
        bookingId: true,
        hallId: true,
        shiftId: true,
        date: true,
        booking: { select: { familyName: true } },
      },
    });

    return rows.map(({ id, bookingId, hallId, shiftId, date, booking }) => ({
      id,
      bookingId,
      familyName: booking.familyName,
      slot: { hallId, shiftId, date: fromDay(date) },
    }));
  }

  /** Holds past their time, across every venue, oldest first. Ids only: each is handled in its own. */
  dueLapses(now: Date, take: number): Promise<{ id: string; organizationId: string }[]> {
    return this.root.booking.findMany({
      where: { status: 'HELD', heldUntil: { lte: now } },
      orderBy: [{ heldUntil: 'asc' }, { id: 'asc' }],
      take,
      select: { id: true, organizationId: true },
    });
  }

  /** Confirmed bookings whose day has passed, across every venue. */
  dueCompletions(before: string, take: number): Promise<{ id: string; organizationId: string }[]> {
    return this.root.booking.findMany({
      where: { status: 'CONFIRMED', date: { lt: toDay(before) } },
      orderBy: [{ date: 'asc' }, { id: 'asc' }],
      take,
      select: { id: true, organizationId: true },
    });
  }
}
