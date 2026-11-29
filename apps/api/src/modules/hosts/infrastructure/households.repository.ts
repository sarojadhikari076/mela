import { isUuid, type InvitationChannel } from '@mela/contracts';
import { Injectable } from '@nestjs/common';

import { PrismaService } from '#core/database/prisma.service.js';
import {
  OccasionPrismaService,
  type OccasionTransaction,
} from '#core/occasion-scope/occasion-prisma.service.js';
import { TenantContext } from '#core/tenancy/tenant-context.js';

const LIVE = { removedAt: null } as const;

const ROW = {
  id: true,
  name: true,
  invited: true,
  phone: true,
  email: true,
  rsvpCount: true,
  rsvpAt: true,
  textedAt: true,
  invitedAt: true,
  invitedVia: true,
  passOrderId: true,
  contactId: true,
} as const;

export type HouseholdRow = {
  id: string;
  name: string;
  invited: number;
  phone: string | null;
  email: string | null;
  rsvpCount: number | null;
  rsvpAt: Date | null;
  textedAt: Date | null;
  /** When Mela sent its invitation, and how (ADR 0015). */
  invitedAt: Date | null;
  invitedVia: InvitationChannel | null;
  passOrderId: string | null;
  contactId: string | null;
};

/** A household's own fields: a mobile in E.164 and an address in lower case, each or none. */
export type HouseholdFields = {
  name: string;
  invited: number;
  phone: string | null;
  email: string | null;
};

/** Where a household is, found across functions from its link (P2b, decision 927). */
export type HouseholdAt = { occasionId: string | null };

/**
 * A function's households and their answers (P2b, decisions 926 to 929), owned by `hosts`. Read
 * and written in the function's own context by the occasion client (decision 1120), still carrying
 * the venue's keys until K1.8, except finding the function a link names, across functions.
 */
@Injectable()
export class HouseholdsRepository {
  constructor(
    private readonly prisma: OccasionPrismaService,
    private readonly root: PrismaService,
    private readonly tenant: TenantContext,
  ) {}

  /** Across functions: where a household's link belongs, or null for none or a removed one. */
  async locate(id: string): Promise<HouseholdAt | null> {
    if (!isUuid(id)) {
      return null;
    }

    return this.root.household.findFirst({
      where: { id, ...LIVE },
      select: { occasionId: true },
    });
  }

  /** The function's live households, in the order the family added them. */
  live(transaction?: OccasionTransaction): Promise<HouseholdRow[]> {
    return (transaction ?? this.prisma.client).household.findMany({
      where: LIVE,
      select: ROW,
      orderBy: { createdAt: 'asc' },
    });
  }

  /** Every pass the function's households were given, removed households' included (P2c). */
  async passOrders(): Promise<string[]> {
    const rows = await this.prisma.client.household.findMany({
      where: { passOrderId: { not: null } },
      select: { passOrderId: true },
    });

    return rows.flatMap(({ passOrderId }) => (passOrderId ? [passOrderId] : []));
  }

  async one(id: string, transaction?: OccasionTransaction) {
    if (!isUuid(id)) {
      return null;
    }

    return (transaction ?? this.prisma.client).household.findFirst({
      where: { id, ...LIVE },
      select: ROW,
    });
  }

  /**
   * One function's changes at a time, so two adds can't pass the limit together. Keyed by the
   * function's id, which a palace's shares with its booking, as the release before 1121 keyed it.
   */
  async lock(transaction: OccasionTransaction, occasionId: string): Promise<void> {
    await transaction.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`booking-households:${occasionId}`}, 0))`;
  }

  countLive(transaction: OccasionTransaction): Promise<number> {
    return transaction.household.count({ where: LIVE });
  }

  /**
   * In the organisation the function's passes are issued in, beside its booking if it has one, and
   * from the inviter's contact when it came from one (decision 1126).
   */
  add(
    transaction: OccasionTransaction,
    bookingId: string | null,
    fields: HouseholdFields,
    contactId: string | null = null,
  ) {
    return transaction.household.create({
      data: { organizationId: this.tenant.organizationId, bookingId, contactId, ...fields },
      select: ROW,
    });
  }

  /** The contacts the function's live households came from, to invite each only once. */
  async invitedContacts(transaction: OccasionTransaction): Promise<Set<string>> {
    const rows = await transaction.household.findMany({
      where: { ...LIVE, contactId: { not: null } },
      select: { contactId: true },
    });

    return new Set(rows.flatMap(({ contactId }) => (contactId ? [contactId] : [])));
  }

  /** A household kept as a contact remembers it, unless it already came from one. */
  async linkContact(id: string, contactId: string): Promise<void> {
    await this.prisma.client.household.updateMany({
      where: { id, ...LIVE, contactId: null },
      data: { contactId },
    });
  }

  async change(transaction: OccasionTransaction, id: string, fields: HouseholdFields) {
    await transaction.household.updateMany({ where: { id, ...LIVE }, data: fields });

    return transaction.household.findFirstOrThrow({ where: { id }, select: ROW });
  }

  /** Removed, not deleted. False if it was already. */
  async remove(transaction: OccasionTransaction, id: string, now: Date) {
    const { count } = await transaction.household.updateMany({
      where: { id, ...LIVE },
      data: { removedAt: now },
    });

    return count > 0;
  }

  /** The household's answer, held to those invited by the table's own CHECK; false once removed. */
  async answer(transaction: OccasionTransaction, id: string, count: number, now: Date) {
    const { count: changed } = await transaction.household.updateMany({
      where: { id, ...LIVE },
      data: { rsvpCount: count, rsvpAt: now },
    });

    return changed > 0;
  }

  async markTexted(id: string, now: Date): Promise<void> {
    await this.prisma.client.household.updateMany({
      where: { id, ...LIVE, textedAt: null },
      data: { textedAt: now },
    });
  }

  /**
   * Its invitation delivered (ADR 0015), once for the send it answers: only while it still stands
   * as it did when the family sent it, so a retried delivery changes nothing. False otherwise.
   */
  async markInvited(
    id: string,
    sentAfter: Date | null,
    at: Date,
    via: InvitationChannel,
  ): Promise<boolean> {
    const { count } = await this.prisma.client.household.updateMany({
      where: { id, ...LIVE, invitedAt: sentAfter },
      data: { invitedAt: at, invitedVia: via, ...(via === 'SMS' && { textedAt: at }) },
    });

    return count > 0;
  }

  /** The household's pass, once: a second issue for it finds the first already there. */
  async setPassOrder(id: string, orderId: string): Promise<boolean> {
    const { count } = await this.prisma.client.household.updateMany({
      where: { id, passOrderId: null },
      data: { passOrderId: orderId },
    });

    return count > 0;
  }
}
