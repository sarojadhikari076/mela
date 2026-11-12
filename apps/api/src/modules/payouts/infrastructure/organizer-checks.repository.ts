import type { ListOrganizerChecksQuery, OrganizerCheckStatus } from '@mela/contracts';
import type { Prisma } from '@mela/db';
import { Injectable } from '@nestjs/common';

import { PrismaService } from '#core/database/prisma.service.js';
import { pageWindow } from '#core/http/pagination.js';

/** Waiting first, because that is staff's work; then the oldest sent, which has waited longest. */
const QUEUE_ORDER: Prisma.OrganizerVerificationOrderByWithRelationInput[] = [
  { submittedAt: { sort: 'asc', nulls: 'last' } },
  { organizationId: 'asc' },
];

const WITH_DOCUMENTS = {
  documents: { where: { uploadedAt: { not: null } }, orderBy: { uploadedAt: 'desc' } },
} as const satisfies Prisma.OrganizerVerificationInclude;

export type CheckRecord = NonNullable<Awaited<ReturnType<OrganizerChecksRepository['find']>>>;

export type CheckChanges = Omit<
  Prisma.OrganizerVerificationUncheckedCreateInput,
  'organizationId' | 'documents' | 'createdAt' | 'updatedAt' | 'version'
>;

/** `organizer_verification` and its documents: one check per organisation (decision 464). */
@Injectable()
export class OrganizerChecksRepository {
  constructor(private readonly prisma: PrismaService) {}

  find(organizationId: string, client: Prisma.TransactionClient = this.prisma) {
    return client.organizerVerification.findUnique({
      where: { organizationId },
      include: WITH_DOCUMENTS,
    });
  }

  /** Taken before a change, so an owner's save and a reviewer's decision never cross. */
  async lock(transaction: Prisma.TransactionClient, organizationId: string) {
    await transaction.$queryRaw`
      SELECT 1 FROM organizer_verification WHERE organization_id = ${organizationId}::uuid FOR UPDATE
    `;

    return this.find(organizationId, transaction);
  }

  async ensure(transaction: Prisma.TransactionClient, organizationId: string): Promise<void> {
    await transaction.organizerVerification.upsert({
      where: { organizationId },
      update: {},
      create: { organizationId },
    });
  }

  async update(
    transaction: Prisma.TransactionClient,
    organizationId: string,
    changes: Partial<CheckChanges>,
  ): Promise<void> {
    await transaction.organizerVerification.update({
      where: { organizationId },
      data: { ...changes, version: { increment: 1 } },
    });
  }

  createDocument(
    transaction: Prisma.TransactionClient,
    data: Prisma.VerificationDocumentUncheckedCreateInput,
  ) {
    return transaction.verificationDocument.create({ data });
  }

  findDocument(organizationId: string, id: string) {
    return this.prisma.verificationDocument.findFirst({ where: { id, organizationId } });
  }

  /** Once, whatever repeats the call. False when it was already confirmed or isn't this one's. */
  async confirmDocument(
    transaction: Prisma.TransactionClient,
    organizationId: string,
    id: string,
    uploadedAt: Date,
  ): Promise<boolean> {
    const { count } = await transaction.verificationDocument.updateMany({
      where: { id, organizationId, uploadedAt: null },
      data: { uploadedAt },
    });

    return count > 0;
  }

  async list({ status, page, pageSize }: ListOrganizerChecksQuery) {
    const where: Prisma.OrganizerVerificationWhereInput = status
      ? { status }
      : { status: { not: 'DRAFT' satisfies OrganizerCheckStatus } };
    const [rows, total] = await Promise.all([
      this.prisma.organizerVerification.findMany({
        where,
        orderBy: QUEUE_ORDER,
        ...pageWindow({ page, pageSize }),
        select: {
          status: true,
          kind: true,
          legalName: true,
          submittedAt: true,
          organization: { select: { id: true, name: true, slug: true } },
        },
      }),
      this.prisma.organizerVerification.count({ where }),
    ]);

    return { rows, total };
  }

  organization(organizationId: string) {
    return this.prisma.organization.findUnique({
      where: { id: organizationId },
      select: { id: true, name: true, slug: true },
    });
  }
}
