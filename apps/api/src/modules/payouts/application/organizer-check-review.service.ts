import { isUuid } from '@mela/contracts';
import type {
  DecideOrganizerCheck,
  ListOrganizerChecksQuery,
  OrganizerCheckList,
  PlatformAction,
  RevealedAccount,
  StaffOrganizerCheck,
} from '@mela/contracts';
import { Injectable } from '@nestjs/common';

import { AuditLog } from '#core/audit/audit-log.js';
import { PrismaService } from '#core/database/prisma.service.js';
import { toPage } from '#core/http/pagination.js';
import { Clock } from '#core/time/clock.js';

import { ObjectStorage } from '../../media/index.js';
import { writeTeamNotice } from '../../organizations/index.js';
import { PlatformAuditRepository } from '../../platform-admin/index.js';
import { statusAfterDecision } from '../domain/organizer-check.js';
import { OrganizerCheckNotFoundError } from '../domain/payout-errors.js';
import { OrganizerChecksRepository } from '../infrastructure/organizer-checks.repository.js';

import { AccountSeal } from './account-seal.js';
import { toCheckView } from './organizer-checks.service.js';

/** Long enough to open a document, short enough that a copied link is soon useless. */
const DOCUMENT_LINK_SECONDS = 300;

const DECISION_ACTIONS: Record<DecideOrganizerCheck['decision'], PlatformAction> = {
  APPROVE: 'ORGANIZER_CHECK_APPROVED',
  REQUEST_CHANGES: 'ORGANIZER_CHECK_CHANGES_REQUESTED',
  REJECT: 'ORGANIZER_CHECK_REJECTED',
};

/** A malformed id finds nothing, as a well-formed one that doesn't exist. */
function known(organizationId: string): void {
  if (!isUuid(organizationId)) {
    throw new OrganizerCheckNotFoundError();
  }
}

/**
 * Mela staff's side of an identity check (decision 464): the queue, the documents behind short
 * links, the account number only on purpose, and a decision the organiser hears about. Every
 * step that shows or changes something is in the platform log, in the same transaction.
 */
@Injectable()
export class OrganizerCheckReview {
  constructor(
    private readonly prisma: PrismaService,
    private readonly checks: OrganizerChecksRepository,
    private readonly storage: ObjectStorage,
    private readonly seal: AccountSeal,
    private readonly log: PlatformAuditRepository,
    private readonly audit: AuditLog,
    private readonly clock: Clock,
  ) {}

  async list(query: ListOrganizerChecksQuery): Promise<OrganizerCheckList> {
    const { rows, total } = await this.checks.list(query);

    return toPage(
      rows.map((row) => ({ ...row, submittedAt: row.submittedAt?.toISOString() ?? null })),
      total,
      query,
    );
  }

  async detail(organizationId: string): Promise<StaffOrganizerCheck> {
    known(organizationId);

    const [record, organization] = await Promise.all([
      this.checks.find(organizationId),
      this.checks.organization(organizationId),
    ]);

    if (!record || !organization) {
      throw new OrganizerCheckNotFoundError();
    }

    const view = toCheckView(record);
    const links = await Promise.all(
      record.documents.map(({ storageKey, fileName }) =>
        this.storage.presignDownload(storageKey, fileName, DOCUMENT_LINK_SECONDS),
      ),
    );

    return {
      ...view,
      organization,
      documents: view.documents.map((document, index) => ({
        ...document,
        url: links[index] ?? '',
      })),
      approvedAt: record.approvedAt?.toISOString() ?? null,
    };
  }

  /** The one place an account number is opened, and it says who looked. */
  async reveal(organizationId: string): Promise<RevealedAccount> {
    known(organizationId);

    return this.prisma.$transaction(async (transaction) => {
      const record = await this.checks.find(organizationId, transaction);

      if (!record?.accountNumberSealed) {
        throw new OrganizerCheckNotFoundError();
      }

      await this.log.record(transaction, {
        action: 'ORGANIZER_ACCOUNT_REVEALED',
        targetType: 'ORGANIZATION',
        targetId: organizationId,
        targetLabel: record.legalName,
      });

      return { accountNumber: this.seal.open(record.accountNumberSealed, organizationId) };
    });
  }

  async decide(
    organizationId: string,
    { decision, note }: DecideOrganizerCheck,
  ): Promise<StaffOrganizerCheck> {
    known(organizationId);

    const actorId = this.audit.actor?.id ?? null;

    await this.prisma.$transaction(async (transaction) => {
      const record = await this.checks.lock(transaction, organizationId);

      if (!record) {
        throw new OrganizerCheckNotFoundError();
      }

      const status = statusAfterDecision(record.status, decision);
      const now = this.clock.now();

      await this.checks.update(transaction, organizationId, {
        status,
        reviewNote: note,
        reviewedAt: now,
        reviewedById: actorId,
        ...(status === 'APPROVED' && { approvedAt: now }),
      });
      await this.log.record(transaction, {
        action: DECISION_ACTIONS[decision],
        targetType: 'ORGANIZATION',
        targetId: organizationId,
        targetLabel: record.legalName,
        reason: note || null,
      });
      await writeTeamNotice(transaction, {
        kind: 'PAYOUT_CHECK_DECIDED',
        organizationId,
        decision,
        note,
      });
    });

    return this.detail(organizationId);
  }
}
