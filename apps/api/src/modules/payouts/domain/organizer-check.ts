import type {
  OrganizerCheckDecision,
  OrganizerCheckMissing,
  OrganizerCheckStatus,
  OrganizerKind,
  VerificationDocumentKind,
} from '@mela/contracts';

import {
  CheckNotDecidableError,
  CheckNotEditableError,
  CheckNotSubmittableError,
} from './payout-errors.js';

/**
 * An organiser's identity check (decision 464), as a state machine:
 *
 *   DRAFT ──submit──▶ SUBMITTED ──approve──▶ APPROVED ──change──▶ SUBMITTED
 *                        │  ▲                      (bank or identity changed: paid again only
 *            ask changes │  │ submit                once staff have looked again)
 *                        ▼  │
 *                  CHANGES_REQUESTED          SUBMITTED ──reject──▶ REJECTED (final)
 *
 * Only staff move a check out of SUBMITTED, and only an APPROVED check can be paid.
 */

export type CheckDetails = {
  kind: OrganizerKind;
  legalName: string;
  panNumber: string;
  registrationNumber: string;
  address: string;
  phone: string;
  bankName: string;
  bankBranch: string;
  accountName: string;
  hasAccountNumber: boolean;
};

/** The documents each kind of organiser sends. A person proves who they are; a company, that it exists. */
export function documentsNeeded(kind: OrganizerKind): readonly VerificationDocumentKind[] {
  return kind === 'COMPANY'
    ? ['COMPANY_REGISTRATION', 'PAN_CERTIFICATE', 'BANK_PROOF']
    : ['IDENTITY', 'PAN_CERTIFICATE', 'BANK_PROOF'];
}

/** What is still to fill in or upload before the check can be sent, in the order a form asks. */
export function missingFor(
  details: CheckDetails,
  uploaded: ReadonlySet<VerificationDocumentKind>,
): OrganizerCheckMissing[] {
  const fields: [OrganizerCheckMissing, boolean][] = [
    ['legalName', details.legalName !== ''],
    ['panNumber', details.panNumber !== ''],
    ['registrationNumber', details.kind === 'INDIVIDUAL' || details.registrationNumber !== ''],
    ['address', details.address !== ''],
    ['phone', details.phone !== ''],
    ['bankName', details.bankName !== ''],
    ['accountName', details.accountName !== ''],
    ['accountNumber', details.hasAccountNumber],
  ];
  const documents = documentsNeeded(details.kind)
    .filter((kind) => !uploaded.has(kind))
    .map((kind): OrganizerCheckMissing => `document:${kind}`);

  return [...fields.filter(([, isThere]) => !isThere).map(([field]) => field), ...documents];
}

/**
 * Where a check goes when its owner saves a change. One waiting for staff, or already approved,
 * goes to them again with the change, because a payout must never go to details nobody has looked
 * at; if the change leaves something missing, it goes back to being a draft. A check sent back for
 * changes stays so until its owner sends it.
 */
export function statusAfterEdit(
  status: OrganizerCheckStatus,
  missing: readonly OrganizerCheckMissing[],
): OrganizerCheckStatus {
  if (status === 'REJECTED') {
    throw new CheckNotEditableError();
  }

  if (status === 'APPROVED' || status === 'SUBMITTED') {
    return missing.length > 0 ? 'DRAFT' : 'SUBMITTED';
  }

  return status;
}

export function statusAfterSubmit(
  status: OrganizerCheckStatus,
  missing: readonly OrganizerCheckMissing[],
): OrganizerCheckStatus {
  if ((status !== 'DRAFT' && status !== 'CHANGES_REQUESTED') || missing.length > 0) {
    throw new CheckNotSubmittableError(missing);
  }

  return 'SUBMITTED';
}

const DECIDED: Record<OrganizerCheckDecision, OrganizerCheckStatus> = {
  APPROVE: 'APPROVED',
  REQUEST_CHANGES: 'CHANGES_REQUESTED',
  REJECT: 'REJECTED',
};

export function statusAfterDecision(
  status: OrganizerCheckStatus,
  decision: OrganizerCheckDecision,
): OrganizerCheckStatus {
  if (status !== 'SUBMITTED') {
    throw new CheckNotDecidableError();
  }

  return DECIDED[decision];
}

export function canBePaid(status: OrganizerCheckStatus | null): boolean {
  return status === 'APPROVED';
}

/** Kept so a screen can name an account without opening the sealed number. */
export function lastFour(accountNumber: string): string {
  return accountNumber.slice(-4);
}
