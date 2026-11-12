import { randomUUID } from 'node:crypto';

import { isUuid, VERIFICATION_DOCUMENT_TYPES } from '@mela/contracts';
import type {
  OrganizerCheck,
  OrganizerCheckDocument,
  PrepareDocument,
  PreparedDocument,
  SaveOrganizerCheck,
  VerificationDocumentKind,
} from '@mela/contracts';
import { Injectable } from '@nestjs/common';
import { z } from 'zod';

import { AuditLog } from '#core/audit/audit-log.js';
import { PrismaService } from '#core/database/prisma.service.js';
import { TenantContext } from '#core/tenancy/tenant-context.js';
import { Clock } from '#core/time/clock.js';

import { ObjectStorage } from '../../media/index.js';
import {
  canBePaid,
  lastFour,
  missingFor,
  statusAfterEdit,
  statusAfterSubmit,
  type CheckDetails,
} from '../domain/organizer-check.js';
import {
  DocumentNotFoundError,
  DocumentNotUploadedError,
  OrganizerCheckEditConflictError,
} from '../domain/payout-errors.js';
import {
  OrganizerChecksRepository,
  type CheckRecord,
} from '../infrastructure/organizer-checks.repository.js';

import { AccountSeal } from './account-seal.js';

const verificationDocumentTypeSchema = z.enum(VERIFICATION_DOCUMENT_TYPES);

const EMPTY_DETAILS: CheckDetails = {
  kind: 'INDIVIDUAL',
  legalName: '',
  panNumber: '',
  registrationNumber: '',
  address: '',
  phone: '',
  bankName: '',
  bankBranch: '',
  accountName: '',
  hasAccountNumber: false,
};

function detailsOf(record: CheckRecord | null): CheckDetails {
  return record
    ? { ...record, hasAccountNumber: record.accountNumberSealed !== null }
    : EMPTY_DETAILS;
}

function uploadedKinds(record: CheckRecord | null): Set<VerificationDocumentKind> {
  return new Set(record?.documents.map(({ kind }) => kind) ?? []);
}

/** What a check says about the organiser, without whether an account number is saved. */
function fieldsOf(details: CheckDetails) {
  const { kind, legalName, panNumber, registrationNumber, address, phone } = details;
  const { bankName, bankBranch, accountName } = details;

  return {
    kind,
    legalName,
    panNumber,
    registrationNumber,
    address,
    phone,
    bankName,
    bankBranch,
    accountName,
  };
}

function toDocumentView(document: CheckRecord['documents'][number]): OrganizerCheckDocument {
  return {
    id: document.id,
    kind: document.kind,
    fileName: document.fileName,
    contentType: verificationDocumentTypeSchema.parse(document.contentType),
    sizeBytes: document.sizeBytes,
    uploadedAt: (document.uploadedAt ?? document.createdAt).toISOString(),
  };
}

const NOT_STARTED = {
  status: 'DRAFT',
  accountNumberLast4: '',
  documents: [],
  reviewNote: '',
  submittedAt: null,
  reviewedAt: null,
  canBePaid: false,
  version: 0,
} as const satisfies Partial<OrganizerCheck>;

/** The owner's view, which never carries the account number itself. */
export function toCheckView(record: CheckRecord | null): OrganizerCheck {
  const details = detailsOf(record);
  const missing = missingFor(details, uploadedKinds(record));

  if (record === null) {
    return { ...fieldsOf(details), ...NOT_STARTED, missing };
  }

  return {
    ...fieldsOf(details),
    status: record.status,
    accountNumberLast4: record.accountNumberLast4,
    documents: record.documents.map(toDocumentView),
    missing,
    reviewNote: record.reviewNote,
    submittedAt: record.submittedAt?.toISOString() ?? null,
    reviewedAt: record.reviewedAt?.toISOString() ?? null,
    canBePaid: canBePaid(record.status),
    version: record.version,
  };
}

/**
 * The owner's side of an identity check (decision 464): filling it in, sending documents straight
 * to private storage, and sending it to Mela. Everything else in the organisation only reads it.
 */
@Injectable()
export class OrganizerChecksService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly checks: OrganizerChecksRepository,
    private readonly storage: ObjectStorage,
    private readonly seal: AccountSeal,
    private readonly audit: AuditLog,
    private readonly tenant: TenantContext,
    private readonly clock: Clock,
  ) {}

  async get(): Promise<OrganizerCheck> {
    return toCheckView(await this.checks.find(this.tenant.organizationId));
  }

  /**
   * `version` is the one the owner's form was filled from, so two people saving the same check
   * can't overwrite each other unseen. An approved check that changes goes back to staff.
   */
  async save(input: SaveOrganizerCheck, version: number): Promise<OrganizerCheck> {
    const { organizationId } = this.tenant;

    await this.prisma.$transaction(async (transaction) => {
      await this.checks.ensure(transaction, organizationId);

      const current = await this.checks.lock(transaction, organizationId);

      if (!current || (current.version !== version && version !== 0)) {
        throw new OrganizerCheckEditConflictError();
      }

      const { accountNumber, ...details } = input;
      const sealed = accountNumber
        ? {
            accountNumberSealed: this.seal.seal(accountNumber, organizationId),
            accountNumberLast4: lastFour(accountNumber),
          }
        : {};
      const after = {
        ...details,
        hasAccountNumber: accountNumber !== undefined || current.accountNumberSealed !== null,
      };
      const status = statusAfterEdit(current.status, missingFor(after, uploadedKinds(current)));

      await this.checks.update(transaction, organizationId, {
        ...details,
        ...sealed,
        status,
        // Sent again to staff with the change, so it joins the back of their queue.
        ...(status === 'SUBMITTED' &&
          current.status === 'APPROVED' && {
            submittedAt: this.clock.now(),
          }),
      });
      await this.audit.record(transaction, {
        organizationId,
        action: 'PAYOUT_DETAILS_CHANGED',
        targetId: organizationId,
        targetLabel: details.legalName || 'Payout details',
        after: {
          status,
          ...(accountNumber !== undefined && { account: `••••${lastFour(accountNumber)}` }),
        },
      });
    });

    return this.get();
  }

  /** A link the browser uploads the file to, for a few minutes, signed for this type and size. */
  async prepareDocument({
    kind,
    fileName,
    contentType,
    sizeBytes,
  }: PrepareDocument): Promise<PreparedDocument> {
    const { organizationId } = this.tenant;
    const id = randomUUID();
    const storageKey = `organizer-checks/${organizationId}/${id}`;

    await this.prisma.$transaction(async (transaction) => {
      await this.checks.ensure(transaction, organizationId);
      await this.checks.createDocument(transaction, {
        id,
        organizationId,
        kind,
        fileName,
        contentType,
        sizeBytes,
        storageKey,
      });
    });

    return {
      id,
      uploadUrl: await this.storage.presignUpload(storageKey, contentType, sizeBytes),
      uploadHeaders: { 'Content-Type': contentType },
    };
  }

  /**
   * Trusts storage, not the browser: the file must be there at the size it was signed for. A new
   * document on an approved check sends it back to staff, as any other change does.
   */
  async confirmDocument(id: string): Promise<OrganizerCheck> {
    const { organizationId } = this.tenant;
    const document = isUuid(id) ? await this.checks.findDocument(organizationId, id) : null;

    if (!document) {
      throw new DocumentNotFoundError();
    }

    if ((await this.storage.uploadSize(document.storageKey)) !== document.sizeBytes) {
      throw new DocumentNotUploadedError();
    }

    await this.prisma.$transaction(async (transaction) => {
      const current = await this.checks.lock(transaction, organizationId);

      if (
        current &&
        (await this.checks.confirmDocument(transaction, organizationId, id, this.clock.now()))
      ) {
        const status = statusAfterEdit(
          current.status,
          missingFor(detailsOf(current), new Set([...uploadedKinds(current), document.kind])),
        );

        await this.checks.update(transaction, organizationId, {
          status,
          ...(status === 'SUBMITTED' &&
            current.status === 'APPROVED' && {
              submittedAt: this.clock.now(),
            }),
        });
      }
    });

    return this.get();
  }

  async submit(): Promise<OrganizerCheck> {
    const { organizationId } = this.tenant;

    await this.prisma.$transaction(async (transaction) => {
      const current = await this.checks.lock(transaction, organizationId);
      const status = statusAfterSubmit(
        current?.status ?? 'DRAFT',
        missingFor(detailsOf(current), uploadedKinds(current)),
      );

      await this.checks.update(transaction, organizationId, {
        status,
        submittedAt: this.clock.now(),
        reviewNote: '',
      });
      await this.audit.record(transaction, {
        organizationId,
        action: 'PAYOUT_CHECK_SUBMITTED',
        targetId: organizationId,
        targetLabel: current?.legalName ?? '',
      });
    });

    return this.get();
  }
}
