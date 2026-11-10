import { describe, expect, it } from 'vitest';

import { IssueTransitionError } from '../domain/issue-errors.js';

import { assertMove, planTriage } from './issue-triage.js';

const now = new Date('2027-07-03T12:00:00.000Z');
const actor = { userId: 'user-1', name: 'Grace' };
const issue = {
  status: 'OPEN',
  priority: 'NORMAL',
  source: 'PUBLIC',
  assigneeId: null,
  relatedIssueId: null,
  related: null,
} as const;
const plan = (input: Parameters<typeof planTriage>[0]['input'], change: object = {}) =>
  planTriage({ issue, input, actor, assignee: null, related: null, now, ...change });

describe('planTriage', () => {
  it('changes nothing, and says nothing, for an edit that repeats what is there', () => {
    expect(plan({ status: 'OPEN', priority: 'NORMAL', assigneeId: null })).toEqual({
      change: {},
      link: undefined,
      messages: [],
      reporterUpdate: null,
    });
  });

  it('tells a reporter their report was resolved, and owes them no reply', () => {
    const { change, messages, reporterUpdate } = plan({ status: 'RESOLVED' });

    expect(change).toEqual({ status: 'RESOLVED', resolvedAt: now, needsReply: false });
    expect(reporterUpdate).toBe('RESOLVED');
    expect(messages).toEqual([expect.objectContaining({ isInternal: false })]);
  });

  it('tells nobody when the team resolves something it logged itself', () => {
    const logged = planTriage({
      issue: { ...issue, source: 'STAFF' },
      input: { status: 'RESOLVED' },
      actor,
      assignee: null,
      related: null,
      now,
    });

    expect(logged.reporterUpdate).toBeNull();
  });

  it('writes one internal line for each field the team changed', () => {
    const { change, messages } = plan(
      { priority: 'URGENT', assigneeId: actor.userId },
      { assignee: actor },
    );

    expect(change).toMatchObject({
      priority: 'URGENT',
      assigneeId: 'user-1',
      assigneeName: 'Grace',
    });
    expect(messages.map(({ body, isInternal }) => [body, isInternal])).toEqual([
      ['Grace set the priority to urgent', true],
      ['Grace took this', true],
    ]);
  });

  it('names the report a link was removed from', () => {
    const { link, messages } = planTriage({
      issue: { ...issue, relatedIssueId: 'issue-2', related: { reference: 'IR-AB12' } as never },
      input: { relatedIssueId: null },
      actor,
      assignee: null,
      related: null,
      now,
    });

    expect(link).toBeNull();
    expect(messages[0]?.body).toBe('Grace removed the link to IR-AB12');
  });
});

describe('assertMove', () => {
  it('refuses a move the rules have no path for, and allows staying put', () => {
    expect(() => {
      assertMove('CLOSED', 'IN_PROGRESS');
    }).toThrow(IssueTransitionError);
    expect(() => {
      assertMove('CLOSED', 'CLOSED');
    }).not.toThrow();
  });
});
