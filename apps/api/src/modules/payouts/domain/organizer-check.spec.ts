import { describe, expect, it } from 'vitest';

import {
  canBePaid,
  documentsNeeded,
  lastFour,
  missingFor,
  statusAfterDecision,
  statusAfterEdit,
  statusAfterSubmit,
  type CheckDetails,
} from './organizer-check.js';
import {
  CheckNotDecidableError,
  CheckNotEditableError,
  CheckNotSubmittableError,
} from './payout-errors.js';

const complete: CheckDetails = {
  kind: 'INDIVIDUAL',
  legalName: 'Pemba Lama',
  panNumber: '301234567',
  registrationNumber: '',
  address: 'Jhamsikhel, Lalitpur',
  phone: '+9779812345678',
  bankName: 'Nabil Bank',
  bankBranch: 'Pulchowk',
  accountName: 'Pemba Lama',
  hasAccountNumber: true,
};
const ALL_PERSON = new Set(['IDENTITY', 'PAN_CERTIFICATE', 'BANK_PROOF'] as const);

describe('what a check needs', () => {
  it('asks a person for proof of who they are, and a company for its registration', () => {
    expect(documentsNeeded('INDIVIDUAL')).toContain('IDENTITY');
    expect(documentsNeeded('COMPANY')).toContain('COMPANY_REGISTRATION');
    expect(documentsNeeded('COMPANY')).not.toContain('IDENTITY');
  });

  it('is nothing more once every field is filled and every document is in', () => {
    expect(missingFor(complete, ALL_PERSON)).toEqual([]);
  });

  it('names each field and document still to do, in the order the form asks', () => {
    expect(
      missingFor({ ...complete, panNumber: '', hasAccountNumber: false }, new Set(['IDENTITY'])),
    ).toEqual(['panNumber', 'accountNumber', 'document:PAN_CERTIFICATE', 'document:BANK_PROOF']);
  });

  it("asks a company for its registration number, which a person doesn't have", () => {
    const company = { ...complete, kind: 'COMPANY' as const };

    expect(missingFor(company, new Set(documentsNeeded('COMPANY')))).toEqual([
      'registrationNumber',
    ]);
  });
});

describe('moving a check along', () => {
  it('sends a complete draft, or a check sent back for changes', () => {
    expect(statusAfterSubmit('DRAFT', [])).toBe('SUBMITTED');
    expect(statusAfterSubmit('CHANGES_REQUESTED', [])).toBe('SUBMITTED');
  });

  it("won't send one with anything missing, and says what", () => {
    expect(() => statusAfterSubmit('DRAFT', ['panNumber'])).toThrow(CheckNotSubmittableError);
  });

  it("won't send one already waiting, approved or refused", () => {
    for (const status of ['SUBMITTED', 'APPROVED', 'REJECTED'] as const) {
      expect(() => statusAfterSubmit(status, [])).toThrow(CheckNotSubmittableError);
    }
  });

  it('sends an approved check back to staff once it changes, so payouts wait for them', () => {
    expect(statusAfterEdit('APPROVED', [])).toBe('SUBMITTED');
    expect(statusAfterEdit('SUBMITTED', [])).toBe('SUBMITTED');
    expect(statusAfterEdit('DRAFT', [])).toBe('DRAFT');
    expect(statusAfterEdit('CHANGES_REQUESTED', [])).toBe('CHANGES_REQUESTED');
  });

  it('makes a waiting or approved check a draft again if the change leaves a gap', () => {
    expect(statusAfterEdit('APPROVED', ['panNumber'])).toBe('DRAFT');
    expect(statusAfterEdit('SUBMITTED', ['document:BANK_PROOF'])).toBe('DRAFT');
  });

  it('keeps a refused check as it is', () => {
    expect(() => statusAfterEdit('REJECTED', [])).toThrow(CheckNotEditableError);
  });

  it('lets staff decide only a check that is waiting for them', () => {
    expect(statusAfterDecision('SUBMITTED', 'APPROVE')).toBe('APPROVED');
    expect(statusAfterDecision('SUBMITTED', 'REQUEST_CHANGES')).toBe('CHANGES_REQUESTED');
    expect(statusAfterDecision('SUBMITTED', 'REJECT')).toBe('REJECTED');
    expect(() => statusAfterDecision('APPROVED', 'APPROVE')).toThrow(CheckNotDecidableError);
    expect(() => statusAfterDecision('DRAFT', 'REJECT')).toThrow(CheckNotDecidableError);
  });

  it('pays only an approved organiser', () => {
    expect(canBePaid('APPROVED')).toBe(true);
    expect(canBePaid('SUBMITTED')).toBe(false);
    expect(canBePaid(null)).toBe(false);
  });

  it('names an account by its last four characters', () => {
    expect(lastFour('00112233445566')).toBe('5566');
  });
});
