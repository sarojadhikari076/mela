import { describe, expect, it } from 'vitest';

import { newIssueReference, signIssue, verifyIssue } from './issue-access.js';
import {
  canLink,
  canMoveTo,
  isTakingReports,
  reporterCanReply,
  startingPriority,
  statusAfterReporterReply,
  statusAfterTeamReply,
  statusLine,
} from './issue-rules.js';

describe('issue status', () => {
  it('moves forward, and only reopens from an end state', () => {
    expect(canMoveTo('OPEN', 'IN_PROGRESS')).toBe(true);
    expect(canMoveTo('OPEN', 'RESOLVED')).toBe(true);
    expect(canMoveTo('IN_PROGRESS', 'CLOSED')).toBe(true);
    expect(canMoveTo('RESOLVED', 'OPEN')).toBe(true);
    expect(canMoveTo('CLOSED', 'OPEN')).toBe(true);
    expect(canMoveTo('RESOLVED', 'CLOSED')).toBe(false);
    expect(canMoveTo('CLOSED', 'RESOLVED')).toBe(false);
    expect(canMoveTo('OPEN', 'OPEN')).toBe(false);
  });

  it('reopens a resolved report when the reporter writes, and never a closed one', () => {
    expect(reporterCanReply('RESOLVED')).toBe(true);
    expect(reporterCanReply('CLOSED')).toBe(false);
    expect(statusAfterReporterReply('RESOLVED')).toBe('OPEN');
    expect(statusAfterReporterReply('IN_PROGRESS')).toBe('IN_PROGRESS');
  });

  it('is in progress after the team first replies', () => {
    expect(statusAfterTeamReply('OPEN')).toBe('IN_PROGRESS');
    expect(statusAfterTeamReply('RESOLVED')).toBe('RESOLVED');
  });

  it('says what changed in words', () => {
    expect(statusLine('RESOLVED', 'Sam')).toBe('Sam marked this resolved');
    expect(statusLine('IN_PROGRESS', 'Sam')).toBe('Sam marked this in progress');
    expect(statusLine('OPEN', 'Sam')).toBe('Sam reopened this');
  });
});

describe('issue rules', () => {
  it('starts safety reports urgent', () => {
    expect(startingPriority('SAFETY')).toBe('URGENT');
    expect(startingPriority('LOST_ITEM')).toBe('NORMAL');
  });

  it('only links a lost report to a found item', () => {
    expect(canLink('LOST_ITEM', 'FOUND_ITEM')).toBe(true);
    expect(canLink('FOUND_ITEM', 'LOST_ITEM')).toBe(true);
    expect(canLink('LOST_ITEM', 'LOST_ITEM')).toBe(false);
    expect(canLink('LOST_ITEM', 'SAFETY')).toBe(false);
  });

  it('takes reports on a live event, and for 30 days after it ends', () => {
    const endsAt = '2030-07-04T22:00:00.000Z';
    const after = (days: number) => new Date(Date.parse(endsAt) + days * 24 * 60 * 60 * 1000);

    expect(isTakingReports({ status: 'PUBLISHED', endsAt }, after(-3))).toBe(true);
    expect(isTakingReports({ status: 'PUBLISHED', endsAt }, after(30))).toBe(true);
    expect(isTakingReports({ status: 'PUBLISHED', endsAt }, after(31))).toBe(false);
    expect(isTakingReports({ status: 'CANCELLED', endsAt }, after(1))).toBe(true);
    expect(isTakingReports({ status: 'DRAFT', endsAt }, after(-3))).toBe(false);
    expect(isTakingReports({ status: 'ARCHIVED', endsAt }, after(-3))).toBe(false);
  });
});

describe('issue access', () => {
  it('makes readable references', () => {
    expect(newIssueReference()).toMatch(/^IR-[A-HJ-NP-Z2-9]{6}$/);
  });

  it('signs a link that a new link version replaces', () => {
    const id = '01970000-0000-7000-8000-000000000001';
    const token = signIssue(id, 1, 'secret');

    expect(verifyIssue(id, 1, token, 'secret')).toBe(true);
    expect(verifyIssue(id, 2, token, 'secret')).toBe(false);
    expect(verifyIssue(id, 1, token, 'another secret')).toBe(false);
    expect(verifyIssue('01970000-0000-7000-8000-000000000002', 1, token, 'secret')).toBe(false);
    expect(verifyIssue(id, 1, `${token}x`, 'secret')).toBe(false);
  });
});
