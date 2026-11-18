import {
  ORGANISER_TERMS_VERSION,
  organizationCountrySchema,
  organizationHome,
  organizationRoleSchema,
  toCurrencyCode,
  vatSettingsSchema,
  type CreateOrganizationInput,
  type Membership,
  type Organization,
  type OrganizationOffers,
  type OrganizationRole,
  type UpdateOrganizationInput,
  type OrganizationProfile,
  type VatSettings,
} from '@mela/contracts';
import type { Prisma } from '@mela/db';
import { Injectable } from '@nestjs/common';

import { isUniqueViolation } from '#core/database/prisma-errors.js';
import { PrismaService } from '#core/database/prisma.service.js';

import { OrganizationSlugTakenError } from '../domain/organization-errors.js';
import type { OrganizationSettings } from '../domain/setting-changes.js';

/** The organisation's name and its VAT settings, read under the lock the change needs. */
export type VatSettingsBefore = { name: string; currency: string; settings: VatSettings };

const ORGANIZATION_VIEW = {
  id: true,
  name: true,
  slug: true,
  brandColor: true,
  currency: true,
  offers: true,
  country: true,
  timeZone: true,
  supportEmail: true,
  supportPhone: true,
  termsVersion: true,
} as const;

type OrganizationRow = Omit<Organization, 'currency' | 'country'> & {
  currency: string;
  country: string;
};

/** The database keeps a currency and country as text, so they are read back into Mela's codes. */
function toOrganization(row: OrganizationRow): Organization {
  return {
    ...row,
    currency: toCurrencyCode(row.currency),
    country: organizationCountrySchema.parse(row.country),
  };
}

const SETTINGS_VIEW = {
  ...ORGANIZATION_VIEW,
  id: false,
  slug: false,
  termsVersion: false,
} as const;

/** The settings a change is recorded against, read under the lock the change needs. */
export type SettingsBefore = OrganizationSettings;

const ORGANIZATION_WITH_SUSPENSION = {
  ...ORGANIZATION_VIEW,
  suspendedAt: true,
  suspendedReason: true,
} as const;

type ToMembershipArgs = OrganizationRow & {
  suspendedAt: Date | null;
  suspendedReason: string | null;
};

/** A membership as stored. The service adds what Mela has switched on for it. */
export type MembershipRow = Omit<Membership, 'features'>;

function toMembership(organization: ToMembershipArgs, role: string): MembershipRow {
  const { suspendedAt, suspendedReason, ...rest } = organization;

  return {
    ...toOrganization(rest),
    role: organizationRoleSchema.parse(role),
    suspension: suspendedAt
      ? { at: suspendedAt.toISOString(), reason: suspendedReason ?? '' }
      : null,
  };
}

/** Run in the creating transaction: the account's limit before, the terms' record after. */
type CreateHooks = {
  beforeCreate: (transaction: Prisma.TransactionClient) => Promise<void>;
  afterCreate: (transaction: Prisma.TransactionClient, created: Organization) => Promise<void>;
};

@Injectable()
export class OrganizationsRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** `beforeCreate` runs in the same transaction, which is where the account's limit is checked. */
  async createWithOwner(
    input: CreateOrganizationInput,
    ownerId: string,
    hooks: CreateHooks,
  ): Promise<Organization> {
    try {
      return await this.prisma.$transaction(async (transaction) => {
        await hooks.beforeCreate(transaction);

        const created = toOrganization(
          await transaction.organization.create({
            data: {
              ...input,
              ...organizationHome(input),
              // Creating it is accepting the terms in force, which the form says (decision 762).
              termsVersion: ORGANISER_TERMS_VERSION,
              termsAcceptedAt: new Date(),
              termsAcceptedById: ownerId,
              members: { create: { userId: ownerId, role: 'owner' } },
            },
            select: ORGANIZATION_VIEW,
          }),
        );

        await hooks.afterCreate(transaction, created);

        return created;
      });
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new OrganizationSlugTakenError();
      }

      throw error;
    }
  }

  async findRole(organizationId: string, userId: string): Promise<OrganizationRole | null> {
    const member = await this.prisma.member.findUnique({
      where: { organizationId_userId: { organizationId, userId } },
      select: { role: true },
    });

    return member && organizationRoleSchema.parse(member.role);
  }

  /** The role, and whether Mela has suspended the organisation, for the policy guard. */
  async findAccess(
    organizationId: string,
    userId: string,
  ): Promise<{ role: OrganizationRole; isSuspended: boolean } | null> {
    const member = await this.prisma.member.findUnique({
      where: { organizationId_userId: { organizationId, userId } },
      select: { role: true, organization: { select: { suspendedAt: true } } },
    });

    return (
      member && {
        role: organizationRoleSchema.parse(member.role),
        isSuspended: member.organization.suspendedAt !== null,
      }
    );
  }

  async listMemberships(userId: string): Promise<MembershipRow[]> {
    const members = await this.prisma.member.findMany({
      where: { userId },
      orderBy: { createdAt: 'asc' },
      select: { role: true, organization: { select: ORGANIZATION_WITH_SUSPENSION } },
    });

    return members.map(({ role, organization }) => toMembership(organization, role));
  }

  /** The organisation as staff viewing it see it: as an admin, who reads everything (499). */
  async findAsViewer(organizationId: string): Promise<MembershipRow | null> {
    const organization = await this.prisma.organization.findUnique({
      where: { id: organizationId },
      select: ORGANIZATION_WITH_SUSPENSION,
    });

    return organization && toMembership(organization, 'admin');
  }

  async findMembership(organizationId: string, userId: string): Promise<MembershipRow | null> {
    const member = await this.prisma.member.findUnique({
      where: { organizationId_userId: { organizationId, userId } },
      select: { role: true, organization: { select: ORGANIZATION_WITH_SUSPENSION } },
    });

    return member && toMembership(member.organization, member.role);
  }

  /**
   * For Mela staff: a reason suspends, and null reinstates. In their transaction, so the
   * platform log is written with it. Null if there's no such organisation.
   */
  async setSuspension(
    transaction: Prisma.TransactionClient,
    organizationId: string,
    reason: string | null,
  ): Promise<{ name: string; wasSuspended: boolean } | null> {
    const organization = await transaction.organization.findUnique({
      where: { id: organizationId },
      select: { name: true, suspendedAt: true },
    });

    if (!organization) {
      return null;
    }

    await transaction.organization.update({
      where: { id: organizationId },
      data: reason
        ? { suspendedAt: organization.suspendedAt ?? new Date(), suspendedReason: reason }
        : { suspendedAt: null, suspendedReason: null },
    });

    return { name: organization.name, wasSuspended: organization.suspendedAt !== null };
  }

  /** What the organisation offers, for a route that belongs to one product line (decision 670). */
  async findOffers(organizationId: string): Promise<OrganizationOffers | null> {
    const row = await this.prisma.organization.findUnique({
      where: { id: organizationId },
      select: { offers: true },
    });

    return row?.offers ?? null;
  }

  async findById(organizationId: string): Promise<Organization | null> {
    const row = await this.prisma.organization.findUnique({
      where: { id: organizationId },
      select: ORGANIZATION_VIEW,
    });

    return row && toOrganization(row);
  }

  /** The public profile at /o/<slug> (decision 527). */
  async findProfile(organizationId: string): Promise<OrganizationProfile> {
    const { about, profileLinks } = await this.prisma.organization.findUniqueOrThrow({
      where: { id: organizationId },
      select: { about: true, profileLinks: true },
    });

    return { about, links: profileLinks };
  }

  async setProfile(organizationId: string, { about, links }: OrganizationProfile): Promise<void> {
    await this.prisma.organization.update({
      where: { id: organizationId },
      data: { about, profileLinks: links },
    });
  }

  async findVatSettings(organizationId: string): Promise<VatSettings> {
    const { vatNumber, vatRateBp } = await this.prisma.organization.findUniqueOrThrow({
      where: { id: organizationId },
      select: { vatNumber: true, vatRateBp: true },
    });

    return vatSettingsSchema.parse({ vatNumber, vatRateBp });
  }

  /** Locks the row, so parallel saves can't each record the same "before". */
  async lockVatSettings(
    transaction: Prisma.TransactionClient,
    organizationId: string,
  ): Promise<VatSettingsBefore> {
    await transaction.$executeRaw`
      SELECT 1 FROM organization WHERE id = ${organizationId}::uuid FOR UPDATE`;

    const { name, currency, vatNumber, vatRateBp } =
      await transaction.organization.findUniqueOrThrow({
        where: { id: organizationId },
        select: { name: true, currency: true, vatNumber: true, vatRateBp: true },
      });

    return {
      name,
      currency: currency.trim(),
      settings: vatSettingsSchema.parse({ vatNumber, vatRateBp }),
    };
  }

  async setVatSettings(
    transaction: Prisma.TransactionClient,
    organizationId: string,
    settings: VatSettings,
  ): Promise<void> {
    await transaction.organization.update({ where: { id: organizationId }, data: settings });
  }

  /** Locks the row, so two saves at once can't each record the same "before". */
  async lockSettings(
    transaction: Prisma.TransactionClient,
    organizationId: string,
  ): Promise<SettingsBefore> {
    await transaction.$executeRaw`
      SELECT 1 FROM organization WHERE id = ${organizationId}::uuid FOR UPDATE`;

    const before = await transaction.organization.findUniqueOrThrow({
      where: { id: organizationId },
      select: SETTINGS_VIEW,
    });

    return { ...before, currency: toCurrencyCode(before.currency) };
  }

  /**
   * Whether a published event of the organisation's is still to come: on sale, or sold and not
   * yet over. A foreign read of `events`' tables, declared in `module-tables.spec.ts`, because
   * `events` sits above this module and can't be asked.
   */
  async hasEventsToCome(
    transaction: Prisma.TransactionClient,
    organizationId: string,
    now: Date,
  ): Promise<boolean> {
    const event = await transaction.event.findFirst({
      where: {
        organizationId,
        status: 'PUBLISHED',
        occurrences: { some: { endsAt: { gt: now } } },
      },
      select: { id: true },
    });

    return event !== null;
  }

  async acceptTerms(
    transaction: Prisma.TransactionClient,
    organizationId: string,
    userId: string,
  ): Promise<Organization> {
    return toOrganization(
      await transaction.organization.update({
        where: { id: organizationId },
        data: {
          termsVersion: ORGANISER_TERMS_VERSION,
          termsAcceptedAt: new Date(),
          termsAcceptedById: userId,
        },
        select: ORGANIZATION_VIEW,
      }),
    );
  }

  /** The slug is untouched: it is an address, and an address that moves breaks links to it. */
  async update(
    transaction: Prisma.TransactionClient,
    organizationId: string,
    changes: UpdateOrganizationInput,
  ): Promise<Organization> {
    return toOrganization(
      await transaction.organization.update({
        where: { id: organizationId },
        data: changes,
        select: ORGANIZATION_VIEW,
      }),
    );
  }
}
